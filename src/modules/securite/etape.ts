import { ROUTES } from "@/lib/routes";

import {
  titulaireDe,
  type ConnexionReponse,
  type EtapeConnexion,
  type EtapeEnCours,
  type Parcours,
} from "./types";

/**
 * Étapes de la connexion (décision 0001 de l'API) : fonctions pures, partagées par les Server
 * Functions, la page de chaque étape et les tests. L'étape en cours vit dans le cookie httpOnly
 * delibera_etape (5 min), encodée en base64url.
 */

const ETAPES: readonly EtapeConnexion[] = [
  "CODE_TOTP",
  "CODE_EMAIL",
  "CHANGEMENT_MOT_DE_PASSE",
  "ENROLEMENT_TOTP",
];

export function estEtapeConnexion(valeur: unknown): valeur is EtapeConnexion {
  return typeof valeur === "string" && (ETAPES as readonly string[]).includes(valeur);
}

/** Étape en cours tirée d'une réponse ETAPE_REQUISE ; `undefined` si la réponse est incomplète. */
export function etapeDepuisReponse(
  reponse: ConnexionReponse,
  parcours: Parcours,
): EtapeEnCours | undefined {
  if (reponse.statut !== "ETAPE_REQUISE") return undefined;
  if (!estEtapeConnexion(reponse.etape) || !reponse.jetonEtape) return undefined;
  return {
    etape: reponse.etape,
    jetonEtape: reponse.jetonEtape,
    parcours,
    titulaire: titulaireDe(reponse.identite),
    tentativesRestantes:
      typeof reponse.tentativesRestantes === "number" ? reponse.tentativesRestantes : undefined,
  };
}

export function encoderEtape(etape: EtapeEnCours): string {
  return Buffer.from(JSON.stringify(etape), "utf8").toString("base64url");
}

/** Relit le cookie ; toute valeur mal formée est ignorée (l'utilisateur repart de la connexion). */
export function decoderEtape(valeur: string | undefined): EtapeEnCours | undefined {
  if (!valeur) return undefined;
  try {
    const v = JSON.parse(Buffer.from(valeur, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    if (!estEtapeConnexion(v.etape) || typeof v.jetonEtape !== "string" || !v.jetonEtape) {
      return undefined;
    }
    const t =
      typeof v.titulaire === "object" && v.titulaire !== null
        ? (v.titulaire as Record<string, unknown>)
        : undefined;
    const ecole =
      typeof t?.ecole === "object" && t.ecole !== null
        ? (t.ecole as Record<string, unknown>)
        : undefined;
    return {
      etape: v.etape,
      jetonEtape: v.jetonEtape,
      parcours: v.parcours === "activation" ? "activation" : "connexion",
      titulaire: titulaireDe(t && { ...t, sigleEcole: ecole?.code, nomEcole: ecole?.nom }),
      tentativesRestantes:
        typeof v.tentativesRestantes === "number" ? v.tentativesRestantes : undefined,
    };
  } catch {
    return undefined;
  }
}

/** Page de l'étape à franchir, avec la page demandée au départ (`?suite=`). */
export function pageEtape(etape: EtapeConnexion, suite: string): string {
  const page =
    etape === "CODE_TOTP" || etape === "CODE_EMAIL"
      ? ROUTES.codeConnexion
      : etape === "CHANGEMENT_MOT_DE_PASSE"
        ? ROUTES.changerMotDePasse
        : ROUTES.enrolement;
  return `${page}?suite=${encodeURIComponent(suite)}`;
}

/**
 * L'API date le verrouillage en UTC sans indiquer le fuseau (LocalDateTime) : on l'ajoute pour que
 * le navigateur ne le lise pas comme une heure locale.
 */
export function dateUtc(valeur: unknown): string | undefined {
  if (typeof valeur !== "string" || valeur === "") return undefined;
  const iso = /(Z|[+-]\d{2}:?\d{2})$/.test(valeur) ? valeur : `${valeur}Z`;
  return Number.isNaN(new Date(iso).getTime()) ? undefined : iso;
}
