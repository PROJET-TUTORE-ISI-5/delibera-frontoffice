"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  constituerJuryFictif,
  publierFictif,
  syntheseFictive,
  validerFictif,
} from "./fictif-cloture";
import { exigerControlesFictifs } from "./fictif-controles";
import type {
  DeliberationVue,
  RapportCloture,
  ResultatAction,
  SyntheseDeliberation,
} from "./types";

/**
 * Server Functions du lot 3 : jury (CU17), synthèse, validation et publication (CU08). L'API
 * décide (A8) : président pour valider, PV_GENERER pour publier, JURY_CONSTITUER pour le jury.
 */

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  DELIBERATION_NON_MODIFIABLE: "deliberation.serveur.juryFige",
  DOSSIERS_EN_ATTENTE: "deliberation.serveur.dossiersEnAttente",
  JURY_INACTIF: "deliberation.serveur.juryInactif",
  PV_NON_SIGNE: "deliberation.serveur.pvNonSigne",
  RESSOURCE_INTROUVABLE: "deliberation.serveur.deliberationIntrouvable",
};
/** Codes dont le détail de l'API est le meilleur message. */
const DETAIL = new Set(["JURY_INVALIDE", "TRANSITION_INTERDITE"]);

async function echec(erreur: unknown): Promise<{ ok: false; message: string; code?: string }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const code = erreur.code;
  const cle = code && !DETAIL.has(code) ? MESSAGES[code] : undefined;
  const message =
    (code && DETAIL.has(code) ? erreur.probleme.detail : undefined) ??
    (cle ? await texteServeur(cle) : await messageErreurApi(erreur, erreur.messageUtilisateur));
  return { ok: false, message, code };
}

const id = z.number().int().nonnegative();

export async function constituerJury(
  deliberationId: number,
  presidentId: number | undefined,
  membreIds: number[],
): Promise<ResultatAction<DeliberationVue>> {
  if (presidentId === undefined)
    return { ok: false, message: await texteServeur("deliberation.serveur.choisirPresident") };
  if (membreIds.length === 0)
    return { ok: false, message: await texteServeur("deliberation.serveur.ajouterMembre") };
  if (![deliberationId, presidentId, ...membreIds].every((x) => id.safeParse(x).success)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.compositionInvalide") };
  }
  try {
    const valeur = config.sessionFictive
      ? constituerJuryFictif(deliberationId, presidentId, membreIds)
      : await appelerApi<DeliberationVue>(`/deliberations/${deliberationId}/jury`, {
          methode: "PUT",
          corps: { presidentId, membreIds },
        });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

/** Synthèse lue juste avant la validation (le dialogue s'ouvre avec des chiffres à jour). */
export async function chargerSynthese(
  deliberationId: number,
): Promise<ResultatAction<SyntheseDeliberation>> {
  try {
    const valeur = config.sessionFictive
      ? syntheseFictive(deliberationId)
      : await appelerApi<SyntheseDeliberation>(`/deliberations/${deliberationId}/synthese`, {
          methode: "GET",
        });
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function validerDeliberation(
  deliberationId: number,
): Promise<ResultatAction<RapportCloture>> {
  try {
    const valeur = config.sessionFictive
      ? validerFictif(deliberationId)
      : await appelerApi<RapportCloture>(`/deliberations/${deliberationId}/validation`, {
          methode: "POST",
        });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function publierResultats(
  deliberationId: number,
): Promise<ResultatAction<{ datePublication: string | null }>> {
  try {
    if (config.sessionFictive) exigerControlesFictifs(deliberationId, "PV_NON_SIGNE");
    const valeur = config.sessionFictive
      ? publierFictif(deliberationId)
      : await appelerApi<{ datePublication: string | null }>(
          `/deliberations/${deliberationId}/publication`,
          { methode: "POST" },
        );
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur: { datePublication: valeur.datePublication } };
  } catch (erreur) {
    return echec(erreur);
  }
}
