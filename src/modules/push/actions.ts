"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

/**
 * Notifications du navigateur (décision 0051 de l'API) : clé VAPID de la plateforme, inscription
 * et retrait de l'abonnement de ce navigateur. Rien n'est journalisé : réglage personnel.
 */

export type ResultatPush<T> = { ok: true; valeur: T } | { ok: false; message: string };

async function echec(): Promise<string> {
  return (await getTranslations("pushWeb"))("echec");
}

/** Clé publique VAPID ; null quand le push web n'est pas configuré (pas d'interrupteur). */
export async function lireClePushWeb(): Promise<ResultatPush<string | null>> {
  try {
    if (config.sessionFictive) return { ok: true, valeur: null };
    const { clePublique } = await appelerApi<{ clePublique: string | null }>(
      "/notifications/appareils/web",
    );
    return { ok: true, valeur: clePublique };
  } catch {
    return { ok: false, message: await echec() };
  }
}

const abonnement = z.object({
  jeton: z.string().url().startsWith("https://").max(1000),
  cleP256dh: z.string().min(1).max(200),
  cleAuth: z.string().min(1).max(100),
  libelle: z.string().max(100).nullable(),
});

/** PUT /notifications/appareils (canal WEB) : ce navigateur reçoit les notifications du compte. */
export async function inscrirePushWeb(
  saisie: z.infer<typeof abonnement>,
): Promise<ResultatPush<null>> {
  const lu = abonnement.safeParse(saisie);
  if (!lu.success) return { ok: false, message: await echec() };
  try {
    if (!config.sessionFictive) {
      await appelerApi("/notifications/appareils", {
        methode: "PUT",
        corps: { canal: "WEB", ...lu.data },
      });
    }
    return { ok: true, valeur: null };
  } catch {
    return { ok: false, message: await echec() };
  }
}

/** POST /notifications/appareils/retrait : coupé, ou à la déconnexion. */
export async function retirerPushWeb(jeton: string): Promise<ResultatPush<null>> {
  if (!z.string().min(1).max(1000).safeParse(jeton).success) {
    return { ok: false, message: await echec() };
  }
  try {
    if (!config.sessionFictive) {
      await appelerApi("/notifications/appareils/retrait", { methode: "POST", corps: { jeton } });
    }
    return { ok: true, valeur: null };
  } catch {
    return { ok: false, message: await echec() };
  }
}
