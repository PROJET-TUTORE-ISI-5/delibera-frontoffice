"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { traduireResultat } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { genererPVFictif, signerPVFictif } from "./fictif";
import type { ProcesVerbalVue } from "./types";

/** Server Functions du lot 1 de M8 (CU09) : générer une version du PV, enregistrer sa signature. */

type Resultat<T> = { ok: true; valeur: T } | { ok: false; message: string; code?: string };

const MESSAGES: Record<string, string> = {
  PV_EN_COURS: "documents.serveur.generationPvDejaCours",
  PV_ALTERE: "documents.serveur.fichierPvCorrespondPlus",
  MODIFICATION_CONCURRENTE: "documents.serveur.pvEteModifieEntre",
};
/** Codes dont le détail de l'API est le meilleur message. */
const DETAIL = new Set(["PV_DEJA_SIGNE", "PV_NON_SIGNABLE", "TRANSITION_INTERDITE"]);

function echec(erreur: unknown): { ok: false; message: string; code?: string } {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "documents.serveur.erreurInattendueSurvenueReessayez" };
  }
  const code = erreur.code;
  const message =
    (code && DETAIL.has(code) ? erreur.probleme.detail : undefined) ??
    (code ? MESSAGES[code] : undefined) ??
    erreur.probleme.detail ??
    `erreursApi.statuts.${erreur.status}`;
  return { ok: false, message, code };
}

const id = z.number().int().positive();

async function genererPVBrut(deliberationId: number): Promise<Resultat<ProcesVerbalVue>> {
  if (!id.safeParse(deliberationId).success)
    return { ok: false, message: "documents.serveur.deliberationInconnue" };
  try {
    const valeur = config.sessionFictive
      ? genererPVFictif(deliberationId)
      : await appelerApi<ProcesVerbalVue>(`/deliberations/${deliberationId}/proces-verbaux`, {
          methode: "POST",
        });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

async function signerPVBrut(pvId: number): Promise<Resultat<ProcesVerbalVue>> {
  if (!id.safeParse(pvId).success) return { ok: false, message: "documents.serveur.pvInconnu" };
  try {
    const valeur = config.sessionFictive
      ? signerPVFictif(pvId)
      : await appelerApi<ProcesVerbalVue>(`/proces-verbaux/${pvId}/signature`, { methode: "POST" });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

// --- Points d'entrée : résultats traduits dans la langue de l'interface (décision 0019) ---

export async function genererPV(
  ...args: Parameters<typeof genererPVBrut>
): ReturnType<typeof genererPVBrut> {
  return traduireResultat(await genererPVBrut(...args));
}

export async function signerPV(
  ...args: Parameters<typeof signerPVBrut>
): ReturnType<typeof signerPVBrut> {
  return traduireResultat(await signerPVBrut(...args));
}
