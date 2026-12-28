"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  confirmerRattrapageFictif,
  exclureRattrapageFictif,
  saisirRattrapageFictif,
} from "./fictif-rattrapage";
import type { RattrapageVue, ResultatAction, SaisieRattrapage } from "./types";

/**
 * Server Functions de l'écran « Résultats de rattrapage » (décision 0032 de l'API) : saisie
 * groupée, confirmation et exclusion d'une note signalée (RATTRAPAGE_SAISIR, avant la séance).
 */

/** Codes dont le détail de l'API est le meilleur message. */
const DETAIL = new Set([
  "NOTE_INVALIDE",
  "RATTRAPAGE_CLOS",
  "NOTE_NON_SIGNALEE",
  "RATTRAPAGE_NON_PREVU",
  "SESSION_ABSENTE",
  "ANNEE_NON_OUVERTE",
]);

async function echec(erreur: unknown): Promise<{ ok: false; message: string; code?: string }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const code = erreur.code;
  const message =
    (code && DETAIL.has(code) ? erreur.probleme.detail : undefined) ??
    (await messageErreurApi(erreur, erreur.messageUtilisateur));
  return { ok: false, message, code };
}

const id = z.number().int().positive();
const saisies = z
  .array(
    z.object({
      inscriptionPedagogiqueId: id,
      valeur: z.number().min(0).max(20).nullable(),
      statut: z.enum(["PRESENT", "ABSENT", "ABSENT_JUSTIFIE", "FRAUDE", "DISPENSE"]),
    }),
  )
  .min(1)
  .max(500);

function revalider() {
  revalidatePath(ROUTES.deliberations, "layout");
}

export async function enregistrerNotesRattrapage(
  deliberationId: number,
  notes: SaisieRattrapage[],
): Promise<ResultatAction<RattrapageVue>> {
  const lues = saisies.safeParse(notes);
  if (!id.safeParse(deliberationId).success || !lues.success) {
    return { ok: false, message: await texteServeur("deliberation.serveur.notesInvalides") };
  }
  try {
    const valeur = config.sessionFictive
      ? saisirRattrapageFictif(deliberationId, lues.data)
      : await appelerApi<RattrapageVue>(`/deliberations/${deliberationId}/rattrapage/notes`, {
          methode: "POST",
          corps: { notes: lues.data },
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

async function traiter(
  deliberationId: number,
  noteId: number,
  action: "confirmation" | "exclusion",
): Promise<ResultatAction<RattrapageVue>> {
  if (!id.safeParse(deliberationId).success || !id.safeParse(noteId).success) {
    return { ok: false, message: await texteServeur("deliberation.serveur.noteInconnue") };
  }
  try {
    const valeur = config.sessionFictive
      ? action === "confirmation"
        ? confirmerRattrapageFictif(deliberationId, noteId)
        : exclureRattrapageFictif(deliberationId, noteId)
      : await appelerApi<RattrapageVue>(
          `/deliberations/${deliberationId}/rattrapage/notes/${noteId}/${action}`,
          { methode: "POST" },
        );
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function confirmerNoteRattrapage(
  deliberationId: number,
  noteId: number,
): Promise<ResultatAction<RattrapageVue>> {
  return traiter(deliberationId, noteId, "confirmation");
}

export async function exclureNoteRattrapage(
  deliberationId: number,
  noteId: number,
): Promise<ResultatAction<RattrapageVue>> {
  return traiter(deliberationId, noteId, "exclusion");
}
