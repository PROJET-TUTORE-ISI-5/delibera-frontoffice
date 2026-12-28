"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  confirmerEnLotFictif,
  recalculerFictif,
  releverFictif,
  statuerFictif,
} from "./fictif-dossier";
import type { DonneesDecision, DossierVue, ResultatDossier } from "./types";

/**
 * Server Functions du dossier (lot 2 : CU05, CU06). Le jury de la délibération seul statue et
 * relève (A8) ; le verrou de la situation lue protège des décisions concurrentes (409).
 */

type Traduction = { message?: string; champ?: "motif" | "ues" | "note"; detail?: true };

const TRADUCTIONS: Readonly<Partial<Record<string, Traduction>>> = {
  MODIFICATION_CONCURRENTE: {
    message: "deliberation.serveur.modificationConcurrente",
  },
  MOTIF_OBLIGATOIRE: { message: "deliberation.serveur.motifObligatoire", champ: "motif" },
  UE_EXIGEES_INCOHERENTES: {
    message: "deliberation.serveur.ueExigees",
    champ: "ues",
  },
  DECISION_INVALIDE: { detail: true },
  RELEVEMENT_INVALIDE: {
    message: "deliberation.serveur.relevementInvalide",
    champ: "note",
  },
  TRANSITION_INTERDITE: { detail: true },
  DELIBERATION_NON_MODIFIABLE: {
    message: "deliberation.serveur.dossierLectureSeule",
  },
  RESSOURCE_INTROUVABLE: { message: "deliberation.serveur.dossierIntrouvable" },
};

async function echec(erreur: unknown): Promise<Extract<ResultatDossier<never>, { ok: false }>> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const t = erreur.code ? TRADUCTIONS[erreur.code] : undefined;
  const message =
    (t?.detail ? erreur.probleme.detail : t?.message ? await texteServeur(t.message) : undefined) ??
    (await messageErreurApi(erreur, erreur.messageUtilisateur));
  return { ok: false, message, code: erreur.code, champ: t?.champ };
}

const id = z.number().int().positive();
const schemaDecision = z.object({
  etat: z.enum([
    "ADMIS",
    "ADMIS_APRES_RATTRAPAGE",
    "SOUS_CONDITION",
    "AJOURNE",
    "BLOQUE_POUR_DETTE",
  ]),
  motif: z.string().trim().min(1, "deliberation.serveur.motifObligatoire"),
  maquetteUeIds: z.array(id),
  verrou: z.number().int().nonnegative(),
});

function revalider() {
  revalidatePath(ROUTES.deliberations, "layout");
}

export async function statuer(
  propositionId: number,
  donnees: DonneesDecision,
): Promise<ResultatDossier<DossierVue>> {
  const verifie = schemaDecision.safeParse(donnees);
  if (!id.safeParse(propositionId).success || !verifie.success) {
    const motifAbsent = verifie.error?.issues.some((i) => i.path[0] === "motif");
    return motifAbsent
      ? {
          ok: false,
          message: await texteServeur("deliberation.serveur.motifObligatoire"),
          champ: "motif",
        }
      : { ok: false, message: await texteServeur("deliberation.serveur.decisionInvalide") };
  }
  if (verifie.data.etat === "SOUS_CONDITION" && verifie.data.maquetteUeIds.length === 0) {
    return {
      ok: false,
      message: await texteServeur(TRADUCTIONS.UE_EXIGEES_INCOHERENTES!.message!),
      champ: "ues",
    };
  }
  try {
    const valeur = config.sessionFictive
      ? statuerFictif(propositionId, verifie.data)
      : await appelerApi<DossierVue>(`/propositions/${propositionId}/decision`, {
          methode: "POST",
          corps: verifie.data,
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function confirmerEnLot(
  deliberationId: number,
  propositionIds: number[],
  motif: string,
): Promise<ResultatDossier<number>> {
  if (!id.safeParse(deliberationId).success || propositionIds.length === 0) {
    return { ok: false, message: await texteServeur("deliberation.serveur.choisirProposition") };
  }
  if (!motif.trim())
    return {
      ok: false,
      message: await texteServeur("deliberation.serveur.motifObligatoire"),
      champ: "motif",
    };
  try {
    const valeur = config.sessionFictive
      ? confirmerEnLotFictif(deliberationId, propositionIds, motif)
      : (
          await appelerApi<{ decisions: number }>(`/deliberations/${deliberationId}/decisions`, {
            methode: "POST",
            corps: { propositionIds, motif: motif.trim() },
          })
        ).decisions;
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function relever(
  resultatEcId: number,
  donnees: { nouvelleNote: number; motif: string; verrou: number },
): Promise<ResultatDossier<DossierVue>> {
  if (!id.safeParse(resultatEcId).success)
    return { ok: false, message: await texteServeur("deliberation.serveur.ecInconnu") };
  if (!Number.isFinite(donnees.nouvelleNote) || donnees.nouvelleNote > 20) {
    return {
      ok: false,
      message: await texteServeur(TRADUCTIONS.RELEVEMENT_INVALIDE!.message!),
      champ: "note",
    };
  }
  if (!donnees.motif.trim()) {
    return {
      ok: false,
      message: await texteServeur("deliberation.serveur.motifObligatoire"),
      champ: "motif",
    };
  }
  const corps = { ...donnees, motif: donnees.motif.trim() };
  try {
    const valeur = config.sessionFictive
      ? releverFictif(resultatEcId, corps)
      : await appelerApi<DossierVue>(`/resultats-ec/${resultatEcId}/relevement`, {
          methode: "POST",
          corps,
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function recalculer(
  situationId: number,
  donnees: { motif: string; verrou: number },
): Promise<ResultatDossier<DossierVue>> {
  if (!id.safeParse(situationId).success)
    return { ok: false, message: await texteServeur("deliberation.serveur.dossierInconnu") };
  if (!donnees.motif.trim()) {
    return {
      ok: false,
      message: await texteServeur("deliberation.serveur.motifObligatoire"),
      champ: "motif",
    };
  }
  const corps = { ...donnees, motif: donnees.motif.trim() };
  try {
    const valeur = config.sessionFictive
      ? recalculerFictif(situationId, corps)
      : await appelerApi<DossierVue>(`/situations/${situationId}/recalcul`, {
          methode: "POST",
          corps,
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
