"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import {
  etatClocheFictif,
  marquerLueFictive,
  marquerToutesLuesFictives,
  nonLuesFictives,
} from "./fictif";
import type { EtatCloche, PageNotifications } from "./types";

/**
 * Server Functions de la cloche (API M10, décision 0039 de l'API). Aucune permission : chacun ne
 * lit que ses notifications. Une erreur ne casse jamais la barre supérieure : la cloche affiche
 * alors un message, ou garde le dernier nombre connu.
 */

export type ResultatCloche<T> = { ok: true; valeur: T } | { ok: false; message: string };

/** Message d'échec, dans la langue de l'utilisateur (décision 0019). */
async function echec(cle: "echec" | "echecTout" = "echec"): Promise<string> {
  return (await getTranslations("notifications"))(cle);
}

/** Taille du panneau : les 20 notifications les plus récentes. */
const TAILLE = 20;

/** Nombre de non lues, pour la pastille. */
export async function compterNonLues(): Promise<ResultatCloche<number>> {
  try {
    if (config.sessionFictive) return { ok: true, valeur: nonLuesFictives() };
    const { nombre } = await appelerApi<{ nombre: number }>("/notifications/non-lues");
    return { ok: true, valeur: nombre };
  } catch {
    return { ok: false, message: await echec() };
  }
}

/** Les notifications les plus récentes et le nombre de non lues, à l'ouverture du panneau. */
export async function chargerCloche(): Promise<ResultatCloche<EtatCloche>> {
  try {
    if (config.sessionFictive) return { ok: true, valeur: etatClocheFictif() };
    const [page, { nombre }] = await Promise.all([
      appelerApi<PageNotifications>("/notifications", { parametres: { page: 0, size: TAILLE } }),
      appelerApi<{ nombre: number }>("/notifications/non-lues"),
    ]);
    return { ok: true, valeur: { notifications: page.content, nonLues: nombre } };
  } catch {
    return { ok: false, message: await echec() };
  }
}

const id = z.number().int().positive();

/** Marque une notification comme lue (au clic, avant d'ouvrir la délibération). */
export async function marquerLue(notificationId: number): Promise<ResultatCloche<null>> {
  if (!id.safeParse(notificationId).success) return { ok: false, message: await echec() };
  try {
    if (config.sessionFictive) {
      return marquerLueFictive(notificationId)
        ? { ok: true, valeur: null }
        : { ok: false, message: await echec() };
    }
    await appelerApi(`/notifications/${notificationId}/lue`, { methode: "POST" });
    return { ok: true, valeur: null };
  } catch {
    return { ok: false, message: await echec() };
  }
}

/** Marque toutes les notifications comme lues. */
export async function marquerToutesLues(): Promise<ResultatCloche<number>> {
  try {
    if (config.sessionFictive) return { ok: true, valeur: marquerToutesLuesFictives() };
    const { nombre } = await appelerApi<{ nombre: number }>("/notifications/lues", {
      methode: "POST",
    });
    return { ok: true, valeur: nombre };
  } catch {
    return { ok: false, message: await echec("echecTout") };
  }
}
