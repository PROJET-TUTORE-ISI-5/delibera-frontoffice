import "server-only";

import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { cache } from "react";

import { appelerApi, lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { messageErreurApi } from "@/i18n/serveur";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { lireEtape } from "@/lib/session/serveur";

import { decoderEtape } from "./etape";
import { compteFictif } from "./mon-compte/fictif";
import {
  CODES_SECURITE,
  MOI_FICTIF,
  moiDepuisApi,
  type EnrolementTotp,
  type EtapeConnexion,
  type EtapeEnCours,
  type IssueGoogleAffichee,
  type JetonEtapeRequete,
  type Moi,
  type Titulaire,
} from "./types";

/**
 * Utilisateur connecté : profil, école, permissions et jurys (GET /api/v1/moi).
 * Une seule lecture par requête, quel que soit le nombre de composants qui l'appellent.
 * À appeler sous une frontière <Suspense> (lecture de cookies, Cache Components).
 */
export const lireMoi = cache(async (): Promise<Moi> => {
  if (config.sessionFictive) return { ...MOI_FICTIF, ...compteFictif() };
  return moiDepuisApi(await lireApi<unknown>("/moi"), FUSEAU_PAR_DEFAUT);
});

const TITULAIRE_FICTIF: Titulaire = {
  prenom: "Session",
  nom: "Exemple",
  email: "session.fictive@exemple.cm",
  ecole: { code: "ECO", nom: "École d'exemple" },
};

/**
 * Étape de connexion en cours (cookie delibera_etape), si c'est bien celle attendue par la page.
 * `undefined` : pas d'étape, étape expirée ou autre étape (lien direct) : retour à la connexion.
 * L'identité vient de la réponse de l'API qui a ouvert l'étape (mot de passe déjà vérifié).
 */
export async function lireEtapeEnCours(
  attendue: EtapeConnexion | readonly EtapeConnexion[],
): Promise<EtapeEnCours | undefined> {
  const attendues: readonly EtapeConnexion[] = typeof attendue === "string" ? [attendue] : attendue;
  const etape = decoderEtape(await lireEtape());
  if (etape && attendues.includes(etape.etape)) return etape;
  if (config.sessionFictive) {
    return {
      etape: attendues[0],
      jetonEtape: "fictif",
      parcours: "connexion",
      titulaire: TITULAIRE_FICTIF,
    };
  }
  return undefined;
}

/** Résultat du démarrage de l'enrôlement de l'application d'authentification. */
export type ResultatEnrolement =
  | { etat: "pret"; enrolement: EnrolementTotp }
  | { etat: "expire" }
  | { etat: "indisponible"; message: string };

/**
 * Étape ENROLEMENT_TOTP : POST /auth/enrolement { jetonEtape } -> { secret, uri }. Chaque appel
 * prépare un nouveau secret (l'ancien QR code ne vaut plus) ; seule la confirmation l'enregistre.
 */
export async function demarrerEnrolement(jetonEtape: string): Promise<ResultatEnrolement> {
  if (config.sessionFictive && jetonEtape === "fictif") {
    return {
      etat: "pret",
      enrolement: {
        secret: "JBSWY3DPEHPK3PXP",
        uri: "otpauth://totp/D%C3%A9lib%C3%A9ra%20(ECO):session.fictive%40exemple.cm?secret=JBSWY3DPEHPK3PXP&issuer=D%C3%A9lib%C3%A9ra%20(ECO)",
      },
    };
  }
  try {
    const enrolement = await appelerApi<EnrolementTotp>("/auth/enrolement", {
      methode: "POST",
      jeton: null,
      corps: { jetonEtape } satisfies JetonEtapeRequete,
    });
    if (!enrolement?.secret || !enrolement.uri?.startsWith("otpauth://")) {
      const t = await getTranslations("securite.serveur");
      return { etat: "indisponible", message: t("reponseInattendue") };
    }
    return { etat: "pret", enrolement };
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.JETON_ETAPE_INVALIDE) {
      return { etat: "expire" };
    }
    const t = await getTranslations("securite.serveur");
    return { etat: "indisponible", message: await messageErreurApi(erreur, t("erreurInattendue")) };
  }
}

/** Cookie très court posé par le retour de Google pour signaler un refus à la page de connexion. */
export const COOKIE_ISSUE_GOOGLE = "delibera_issue_google";

/** Refus signalé par le retour de Google (lu par la page de connexion, côté serveur). */
export async function lireIssueGoogle(): Promise<IssueGoogleAffichee | undefined> {
  const valeur = (await cookies()).get(COOKIE_ISSUE_GOOGLE)?.value;
  if (!valeur) return undefined;
  try {
    const issue = JSON.parse(
      Buffer.from(valeur, "base64url").toString("utf8"),
    ) as IssueGoogleAffichee;
    return ["non-rattache", "desactive", "suspendue", "echec"].includes(issue.type)
      ? issue
      : undefined;
  } catch {
    return undefined;
  }
}
