import "server-only";

import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

/** Ce que le lien d'invitation permet d'afficher (InvitationReponse de l'API, décision 0044). */
export type ContexteInvitation = {
  prenom: string;
  nom: string;
  email: string;
  nomEcole: string;
  sigleEcole: string;
  /** Fin de validité du lien (instant UTC). */
  expireLe: string;
};

const CONTEXTE_FICTIF: ContexteInvitation = {
  prenom: "Session",
  nom: "Exemple",
  email: "session.fictive@exemple.cm",
  nomEcole: "École d'exemple",
  sigleEcole: "ECO",
  expireLe: "2030-01-01T00:00:00Z",
};

/** Contexte de l'invitation, ou `undefined` si le lien est expiré, déjà utilisé ou retiré. */
export async function lireInvitation(jeton: string): Promise<ContexteInvitation | undefined> {
  if (config.sessionFictive) return CONTEXTE_FICTIF;
  try {
    return await appelerApi<ContexteInvitation>("/auth/invitation/contexte", {
      methode: "POST",
      jeton: null,
      corps: { jeton },
    });
  } catch {
    return undefined;
  }
}
