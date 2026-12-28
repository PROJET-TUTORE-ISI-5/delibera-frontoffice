"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import type { TraducteurLibre } from "@/i18n/cles";
import { traduireMessage } from "@/i18n/cles";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { messageCodeIncorrect, messageMotDePasseNonConforme } from "../messages";
import { qrCodeDe } from "../qr-code";
import { schemaCode, schemaMotDePasseActuel, schemaNouveauMotDePasse } from "../schemas";
import { CODES_SECURITE } from "../types";
import {
  changerMotDePasseFictif,
  confirmerChangementFictif,
  demarrerActivationFictive,
  demarrerChangementFictif,
  fermerAutresSessionsFictives,
  fermerSessionFictive,
} from "./fictif";
import { messageSessionsFermees, messageVerrouillage } from "./libelles";
import type {
  ApplicationReponse,
  ChangerMotDePasseRequete,
  CodeTotpRequete,
  FermetureReponse,
  ResultatAction,
} from "./types";

/**
 * Server Functions de « Mon compte » (SPEC.md du module, § 3.3 bis). Elles valident leurs entrées
 * (zod), puis l'API décide : le compte et la session sont ceux du jeton d'accès, jamais un
 * identifiant envoyé par le navigateur. Routes : MonCompteController de delibera-core-api.
 * Messages dans la langue de l'utilisateur (« securite.monCompte.serveur », décision 0019).
 */

/** État d'un formulaire de « Mon compte » : message général, erreurs par champ, réussite. */
export type EtatMonCompte = {
  message?: string;
  erreurs?: Record<string, string>;
  succes?: boolean;
};

/** Première étape du changement d'application : la nouvelle à enregistrer, ou un refus. */
export type EtatNouvelleApplication = EtatMonCompte & {
  nouvelle?: { enrolement: ApplicationReponse; qrCode?: string };
};

/** Seconde étape : `recommencer` si l'API a oublié la demande (ENROLEMENT_NON_DEMARRE). */
export type EtatConfirmationApplication = EtatMonCompte & { recommencer?: boolean };

const identifiantSession = z.number().int().positive();

/** Traducteur racine, dans la langue de l'utilisateur. */
async function traducteur(): Promise<TraducteurLibre> {
  return (await getTranslations()) as unknown as TraducteurLibre;
}

/** Message de « securite.monCompte.serveur ». */
async function texte(cle: string): Promise<string> {
  return (await traducteur())(`securite.monCompte.serveur.${cle}` as never);
}

async function erreursDe(...issues: z.ZodError["issues"][]): Promise<Record<string, string>> {
  const t = await traducteur();
  return Object.fromEntries(
    issues.flat().map((i) => [String(i.path[0] ?? "formulaire"), traduireMessage(t, i.message)]),
  );
}

async function codeIncorrect(tentativesRestantes: unknown): Promise<string> {
  return messageCodeIncorrect(await traducteur(), tentativesRestantes);
}

/** Refus commun aux actions : compte verrouillé (423), sinon le message de l'API. */
async function messageDeRefus(erreur: unknown, cleParDefaut: string): Promise<string> {
  if (!estErreurApi(erreur)) return texte(cleParDefaut);
  const t = await traducteur();
  if (erreur.code === CODES_SECURITE.COMPTE_VERROUILLE) {
    return messageVerrouillage(t, erreur.probleme.verrouilleJusqua);
  }
  const traduction = `erreursApi.codes.${erreur.code}`;
  if (erreur.code && t.has(traduction as never)) return t(traduction as never);
  return erreur.messageUtilisateur;
}

/**
 * Changer son mot de passe (PUT /moi/mot-de-passe, 204). Le mot de passe actuel faux compte dans
 * les 5 échecs du verrouillage ; les autres sessions du compte sont fermées, la courante reste.
 */
export async function changerMonMotDePasse(donnees: FormData): Promise<EtatMonCompte> {
  const actuel = schemaMotDePasseActuel.safeParse({
    motDePasseActuel: donnees.get("motDePasseActuel") ?? "",
  });
  const nouveau = schemaNouveauMotDePasse.safeParse({
    motDePasse: donnees.get("motDePasse") ?? "",
    confirmation: donnees.get("confirmation") ?? "",
  });
  if (!actuel.success || !nouveau.success) {
    return {
      erreurs: await erreursDe(actuel.error?.issues ?? [], nouveau.error?.issues ?? []),
    };
  }
  const corps: ChangerMotDePasseRequete = {
    motDePasseActuel: actuel.data.motDePasseActuel,
    nouveauMotDePasse: nouveau.data.motDePasse,
  };

  try {
    if (config.sessionFictive) {
      if (!changerMotDePasseFictif(corps.motDePasseActuel)) {
        return { erreurs: { motDePasseActuel: await texte("actuelIncorrect") } };
      }
    } else {
      await appelerApi("/moi/mot-de-passe", { methode: "PUT", corps });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.MOT_DE_PASSE_ACTUEL_INCORRECT) {
        return { erreurs: { motDePasseActuel: await texte("actuelIncorrect") } };
      }
      if (erreur.code === CODES_SECURITE.MOT_DE_PASSE_NON_CONFORME) {
        return {
          erreurs: {
            motDePasse: messageMotDePasseNonConforme(
              await traducteur(),
              erreur.probleme.reglesNonRespectees,
            ),
          },
        };
      }
    }
    return { message: await messageDeRefus(erreur, "motDePasseNonChange") };
  }
  revalidatePath(ROUTES.monCompte);
  return { succes: true };
}

/** Fermer une de ses sessions (DELETE /moi/sessions/{id}, 204) : elle devra se reconnecter. */
export async function fermerUneSession(id: number): Promise<ResultatAction> {
  if (!identifiantSession.safeParse(id).success) {
    return { ok: false, message: await texte("sessionIntrouvable") };
  }
  try {
    if (config.sessionFictive) {
      if (!fermerSessionFictive(id)) {
        revalidatePath(ROUTES.monCompte);
        return { ok: false, message: await texte("sessionDejaFermee") };
      }
    } else {
      await appelerApi(`/moi/sessions/${id}`, { methode: "DELETE" });
    }
  } catch (erreur) {
    // 404 RESSOURCE_INTROUVABLE : déjà fermée ou expirée. La liste est relue.
    if (estErreurApi(erreur) && erreur.status === 404) {
      revalidatePath(ROUTES.monCompte);
      return { ok: false, message: await texte("sessionDejaFermee") };
    }
    return { ok: false, message: await messageDeRefus(erreur, "sessionNonFermee") };
  }
  revalidatePath(ROUTES.monCompte);
  return { ok: true, message: await texte("sessionFermee") };
}

/** Fermer toutes ses autres sessions (POST /moi/sessions/fermeture-des-autres). */
export async function fermerLesAutresSessions(): Promise<ResultatAction> {
  let fermees: number;
  try {
    if (config.sessionFictive) {
      fermees = fermerAutresSessionsFictives();
    } else {
      const reponse = await appelerApi<FermetureReponse>("/moi/sessions/fermeture-des-autres", {
        methode: "POST",
      });
      fermees = typeof reponse?.sessionsFermees === "number" ? reponse.sessionsFermees : 0;
    }
  } catch (erreur) {
    return {
      ok: false,
      message: await messageDeRefus(erreur, "autresNonFermees"),
    };
  }
  revalidatePath(ROUTES.monCompte);
  return { ok: true, message: messageSessionsFermees(await traducteur(), fermees) };
}

/**
 * Changer d'application, étape 1 (POST /moi/application-authentification) : un code de
 * l'application actuelle, puis l'API renvoie la clé et l'URI de la nouvelle. L'ancienne reste
 * seule valable jusqu'à la confirmation. Le QR code est dessiné ici, côté serveur (décision 0007).
 */
export async function demarrerChangementApplication(
  code: string,
): Promise<EtatNouvelleApplication> {
  const saisie = schemaCode.safeParse({ code });
  if (!saisie.success) return { erreurs: await erreursDe(saisie.error.issues) };

  let enrolement: ApplicationReponse | undefined;
  try {
    if (config.sessionFictive) {
      enrolement = demarrerChangementFictif(saisie.data.code);
      if (!enrolement) return { erreurs: { code: await codeIncorrect(undefined) } };
    } else {
      enrolement = await appelerApi<ApplicationReponse>("/moi/application-authentification", {
        methode: "POST",
        corps: saisie.data satisfies CodeTotpRequete,
      });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: await codeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (erreur.code === CODES_SECURITE.AUCUNE_APPLICATION_AUTHENTIFICATION) {
        return { message: await texte("aucuneApplication") };
      }
    }
    return { message: await messageDeRefus(erreur, "verificationEchouee") };
  }
  if (!enrolement?.secret || !enrolement.uri?.startsWith("otpauth://")) {
    return { message: (await traducteur())("securite.serveur.reponseInattendue" as never) };
  }
  return { nouvelle: { enrolement, qrCode: await qrCodeDe(enrolement.uri) } };
}

/**
 * Activer une application, étape 1 (POST /moi/application-authentification/activation, décision
 * 0038 de l'API) : pour un compte qui n'en a pas, la clé et l'URI de la nouvelle. La session prouve
 * déjà le second facteur (code e-mail) : aucun code demandé. La confirmation est celle du
 * changement.
 */
export async function demarrerActivationApplication(): Promise<EtatNouvelleApplication> {
  let enrolement: ApplicationReponse | undefined;
  try {
    enrolement = config.sessionFictive
      ? demarrerActivationFictive()
      : await appelerApi<ApplicationReponse>("/moi/application-authentification/activation", {
          methode: "POST",
        });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.APPLICATION_DEJA_ENREGISTREE) {
      return {
        message: await texte("applicationDejaEnregistree"),
      };
    }
    return { message: await messageDeRefus(erreur, "activationEchouee") };
  }
  if (!enrolement?.secret || !enrolement.uri?.startsWith("otpauth://")) {
    return { message: (await traducteur())("securite.serveur.reponseInattendue" as never) };
  }
  return { nouvelle: { enrolement, qrCode: await qrCodeDe(enrolement.uri) } };
}

/**
 * Changer ou activer une application, étape 2 (POST
 * /moi/application-authentification/confirmation, 204) : un code de la nouvelle application la
 * confirme ; elle remplace alors l'ancienne s'il y en avait une.
 */
export async function confirmerChangementApplication(
  code: string,
): Promise<EtatConfirmationApplication> {
  const saisie = schemaCode.safeParse({ code });
  if (!saisie.success) return { erreurs: await erreursDe(saisie.error.issues) };

  try {
    if (config.sessionFictive) {
      const issue = confirmerChangementFictif(saisie.data.code);
      if (issue === "code-invalide") return { erreurs: { code: await codeIncorrect(undefined) } };
      if (issue === "non-demarree") return { message: await texte("demandeExpiree"), recommencer: true };
    } else {
      await appelerApi("/moi/application-authentification/confirmation", {
        methode: "POST",
        corps: saisie.data satisfies CodeTotpRequete,
      });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: await codeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (erreur.code === CODES_SECURITE.ENROLEMENT_NON_DEMARRE) {
        return { message: await texte("demandeExpiree"), recommencer: true };
      }
    }
    return { message: await messageDeRefus(erreur, "verificationEchouee") };
  }
  revalidatePath(ROUTES.monCompte);
  return { succes: true };
}
