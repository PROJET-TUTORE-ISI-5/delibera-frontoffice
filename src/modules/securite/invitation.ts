"use server";

import { getTranslations } from "next-intl/server";

import { messageErreurApi } from "@/i18n/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

/**
 * Réponse à une invitation dans une autre école (décision 0044 de l'API). Le jeton du lien prouve
 * l'accès à la boîte mail : aucune session n'est demandée, comme pour l'activation.
 */
export type EtatInvitation = {
  issue?: "acceptee" | "refusee";
  /** Lien expiré, déjà utilisé ou invitation retirée. */
  invalide?: boolean;
  message?: string;
};

const CODE_INVALIDE = "INVITATION_INVALIDE";

export async function repondreInvitation(
  _etat: EtatInvitation,
  donnees: FormData,
): Promise<EtatInvitation> {
  const jeton = String(donnees.get("jeton") ?? "");
  const reponse = donnees.get("reponse") === "refus" ? "refus" : "acceptation";
  if (!jeton) return { invalide: true };
  if (!config.sessionFictive) {
    try {
      await appelerApi(`/auth/invitation/${reponse}`, {
        methode: "POST",
        jeton: null,
        corps: { jeton },
      });
    } catch (erreur) {
      if (estErreurApi(erreur) && erreur.code === CODE_INVALIDE) return { invalide: true };
      return {
        message: await messageErreurApi(
          erreur,
          (await getTranslations("securite.invitation"))("echec"),
        ),
      };
    }
  }
  return { issue: reponse === "refus" ? "refusee" : "acceptee" };
}
