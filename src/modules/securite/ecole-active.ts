"use server";

import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { z } from "zod";

import { messageErreurApi } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";
import { remplacerJetonAcces } from "@/lib/session/serveur";

/**
 * Changement d'école (décision 0044 de l'API) : POST /moi/ecole-active renvoie un nouveau jeton
 * d'accès pour la même session, rattachée désormais à l'école choisie ; l'API la retient pour la
 * prochaine connexion. Retour au tableau de bord : la page ouverte appartenait à l'autre école.
 */
export async function changerEcole(ecoleId: number): Promise<{ message: string } | undefined> {
  if (!z.number().int().positive().safeParse(ecoleId).success) {
    return { message: (await getTranslations("selecteurEcole"))("echec") };
  }
  if (!config.sessionFictive) {
    try {
      const jetons = await appelerApi<{ jetonAcces: string; expireDans: number }>(
        "/moi/ecole-active",
        { methode: "POST", corps: { ecoleId } },
      );
      await remplacerJetonAcces(jetons.jetonAcces, jetons.expireDans);
    } catch (erreur) {
      return {
        message: await messageErreurApi(erreur, (await getTranslations("selecteurEcole"))("echec")),
      };
    }
  }
  redirect(ROUTES.accueil);
}
