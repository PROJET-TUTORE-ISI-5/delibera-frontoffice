"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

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

const MESSAGE_ACTUEL_INCORRECT =
  "Mot de passe actuel incorrect. Après 5 essais faux, le compte est verrouillé 15 minutes.";
const MESSAGE_AUCUNE_APPLICATION =
  "Aucune application d’authentification n’est enregistrée pour votre compte : il n’y a rien à remplacer.";
const MESSAGE_DEMANDE_EXPIREE =
  "La demande n’est plus valable. Recommencez avec un code de votre application actuelle.";
const MESSAGE_REPONSE_INATTENDUE = "Réponse inattendue du serveur. Réessayez dans un instant.";

const identifiantSession = z.number().int().positive();

function erreursDe(...issues: z.ZodError["issues"][]): Record<string, string> {
  return Object.fromEntries(
    issues.flat().map((i) => [String(i.path[0] ?? "formulaire"), i.message]),
  );
}

/** Refus commun aux actions : compte verrouillé (423), sinon le message de l'API. */
function messageDeRefus(erreur: unknown, parDefaut: string): string {
  if (!estErreurApi(erreur)) return parDefaut;
  if (erreur.code === CODES_SECURITE.COMPTE_VERROUILLE) {
    return messageVerrouillage(erreur.probleme.verrouilleJusqua);
  }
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
      erreurs: erreursDe(actuel.error?.issues ?? [], nouveau.error?.issues ?? []),
    };
  }
  const corps: ChangerMotDePasseRequete = {
    motDePasseActuel: actuel.data.motDePasseActuel,
    nouveauMotDePasse: nouveau.data.motDePasse,
  };

  try {
    if (config.sessionFictive) {
      if (!changerMotDePasseFictif(corps.motDePasseActuel)) {
        return { erreurs: { motDePasseActuel: MESSAGE_ACTUEL_INCORRECT } };
      }
    } else {
      await appelerApi("/moi/mot-de-passe", { methode: "PUT", corps });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.MOT_DE_PASSE_ACTUEL_INCORRECT) {
        return { erreurs: { motDePasseActuel: MESSAGE_ACTUEL_INCORRECT } };
      }
      if (erreur.code === CODES_SECURITE.MOT_DE_PASSE_NON_CONFORME) {
        return {
          erreurs: {
            motDePasse: messageMotDePasseNonConforme(erreur.probleme.reglesNonRespectees),
          },
        };
      }
    }
    return { message: messageDeRefus(erreur, "Le mot de passe n’a pas pu être changé.") };
  }
  revalidatePath(ROUTES.monCompte);
  return { succes: true };
}

/** Fermer une de ses sessions (DELETE /moi/sessions/{id}, 204) : elle devra se reconnecter. */
export async function fermerUneSession(id: number): Promise<ResultatAction> {
  if (!identifiantSession.safeParse(id).success) {
    return { ok: false, message: "Cette session est introuvable." };
  }
  try {
    if (config.sessionFictive) {
      if (!fermerSessionFictive(id)) {
        revalidatePath(ROUTES.monCompte);
        return { ok: false, message: "Cette session était déjà fermée." };
      }
    } else {
      await appelerApi(`/moi/sessions/${id}`, { methode: "DELETE" });
    }
  } catch (erreur) {
    // 404 RESSOURCE_INTROUVABLE : déjà fermée ou expirée. La liste est relue.
    if (estErreurApi(erreur) && erreur.status === 404) {
      revalidatePath(ROUTES.monCompte);
      return { ok: false, message: "Cette session était déjà fermée." };
    }
    return { ok: false, message: messageDeRefus(erreur, "La session n’a pas pu être fermée.") };
  }
  revalidatePath(ROUTES.monCompte);
  return { ok: true, message: "La session a été fermée." };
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
      message: messageDeRefus(erreur, "Les autres sessions n’ont pas pu être fermées."),
    };
  }
  revalidatePath(ROUTES.monCompte);
  return { ok: true, message: messageSessionsFermees(fermees) };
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
  if (!saisie.success) return { erreurs: erreursDe(saisie.error.issues) };

  let enrolement: ApplicationReponse | undefined;
  try {
    if (config.sessionFictive) {
      enrolement = demarrerChangementFictif(saisie.data.code);
      if (!enrolement) return { erreurs: { code: messageCodeIncorrect(undefined) } };
    } else {
      enrolement = await appelerApi<ApplicationReponse>("/moi/application-authentification", {
        methode: "POST",
        corps: saisie.data satisfies CodeTotpRequete,
      });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: messageCodeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (erreur.code === CODES_SECURITE.AUCUNE_APPLICATION_AUTHENTIFICATION) {
        return { message: MESSAGE_AUCUNE_APPLICATION };
      }
    }
    return { message: messageDeRefus(erreur, "La vérification a échoué. Réessayez.") };
  }
  if (!enrolement?.secret || !enrolement.uri?.startsWith("otpauth://")) {
    return { message: MESSAGE_REPONSE_INATTENDUE };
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
        message: "Une application est déjà enregistrée : utilisez « Changer d’application ».",
      };
    }
    return { message: messageDeRefus(erreur, "L’activation n’a pas pu commencer. Réessayez.") };
  }
  if (!enrolement?.secret || !enrolement.uri?.startsWith("otpauth://")) {
    return { message: MESSAGE_REPONSE_INATTENDUE };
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
  if (!saisie.success) return { erreurs: erreursDe(saisie.error.issues) };

  try {
    if (config.sessionFictive) {
      const issue = confirmerChangementFictif(saisie.data.code);
      if (issue === "code-invalide") return { erreurs: { code: messageCodeIncorrect(undefined) } };
      if (issue === "non-demarree") return { message: MESSAGE_DEMANDE_EXPIREE, recommencer: true };
    } else {
      await appelerApi("/moi/application-authentification/confirmation", {
        methode: "POST",
        corps: saisie.data satisfies CodeTotpRequete,
      });
    }
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: messageCodeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (erreur.code === CODES_SECURITE.ENROLEMENT_NON_DEMARRE) {
        return { message: MESSAGE_DEMANDE_EXPIREE, recommencer: true };
      }
    }
    return { message: messageDeRefus(erreur, "La vérification a échoué. Réessayez.") };
  }
  revalidatePath(ROUTES.monCompte);
  return { succes: true };
}
