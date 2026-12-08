import type { EnrolementTotp } from "../types";

/**
 * Contrat des actions de « Mon compte » (MonCompteController et MonCompteDto de
 * delibera-core-api, Swagger « M1 – Sécurité et accès »). Le compte et la session sont ceux du
 * jeton d'accès : le client n'envoie jamais d'identifiant de compte.
 */

/** PUT /moi/mot-de-passe (204). Les autres sessions du compte sont fermées, la courante reste. */
export type ChangerMotDePasseRequete = { motDePasseActuel: string; nouveauMotDePasse: string };

/**
 * Code à 6 chiffres : de l'application actuelle (POST /moi/application-authentification), puis de
 * la nouvelle (POST /moi/application-authentification/confirmation, 204).
 */
export type CodeTotpRequete = { code: string };

/** Nouvelle application à enregistrer : clé et URI otpauth://, le client dessine le QR code. */
export type ApplicationReponse = EnrolementTotp;

/** Session ouverte du compte (GET /moi/sessions), la plus récemment active d'abord. Instants UTC. */
export type SessionReponse = {
  id: number;
  /** En-tête User-Agent de la connexion ; nul s'il était absent. */
  appareil: string | null;
  adresseIp: string | null;
  ouverteLe: string;
  derniereActivite: string;
  /** Session de la requête : celle de ce navigateur. */
  courante: boolean;
};

/** POST /moi/sessions/fermeture-des-autres. */
export type FermetureReponse = { sessionsFermees: number };

/** Résultat d'une action de « Mon compte » appelée hors formulaire (fermer une session). */
export type ResultatAction = { ok: true; message: string } | { ok: false; message: string };

function texteOuNul(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

/** Réponse de GET /moi/sessions -> sessions lisibles ; les éléments incomplets sont ignorés. */
export function sessionsDepuisApi(donnees: unknown): SessionReponse[] {
  if (!Array.isArray(donnees)) return [];
  return donnees.flatMap((s): SessionReponse[] => {
    if (typeof s !== "object" || s === null) return [];
    const d = s as Record<string, unknown>;
    if (typeof d.id !== "number" || typeof d.ouverteLe !== "string") return [];
    return [
      {
        id: d.id,
        appareil: texteOuNul(d.appareil),
        adresseIp: texteOuNul(d.adresseIp),
        ouverteLe: d.ouverteLe,
        derniereActivite: typeof d.derniereActivite === "string" ? d.derniereActivite : d.ouverteLe,
        courante: d.courante === true,
      },
    ];
  });
}
