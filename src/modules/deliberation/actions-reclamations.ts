"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { dossierFictif } from "./fictif-dossier";
import {
  autoriserReouvertureFictive,
  cloturerReclamationFictive,
  demanderReouvertureFictive,
  enregistrerReclamationFictive,
} from "./fictif-reclamations";
import type { DossierVue, ECContestable, ReclamationVue, ResultatAction } from "./types";

/**
 * Server Functions du lot 4 (CU14) : le gestionnaire enregistre, demande la réouverture et
 * clôt (RECLAMATION_TRAITER) ; le président autorise la réouverture (REOUVERTURE_AUTORISER).
 */

type Echec = { ok: false; message: string; code?: string; champ?: "motif" };

/** Codes dont le détail de l'API est le meilleur message. */
const DETAIL = new Set(["RECLAMATION_INVALIDE", "TRANSITION_INTERDITE"]);

async function echec(erreur: unknown): Promise<Echec> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const code = erreur.code;
  if (code === "MOTIF_OBLIGATOIRE") {
    return {
      ok: false,
      code,
      champ: "motif",
      message: await texteServeur("deliberation.serveur.champObligatoire"),
    };
  }
  const message =
    (code && DETAIL.has(code) ? erreur.probleme.detail : undefined) ??
    (await messageErreurApi(erreur, erreur.messageUtilisateur));
  return { ok: false, message, code };
}

const id = z.number().int().positive();

function revalider() {
  revalidatePath(ROUTES.deliberations, "layout");
}

/** EC de la situation en vigueur de l'étudiant, pour choisir l'objet contesté. */
export async function chargerEcsContestables(
  situationId: number,
): Promise<ResultatAction<ECContestable[]>> {
  if (!id.safeParse(situationId).success)
    return { ok: false, message: await texteServeur("deliberation.serveur.dossierInconnu") };
  try {
    const dossier = config.sessionFictive
      ? dossierFictif(situationId)
      : await appelerApi<DossierVue>(`/situations/${situationId}`, { methode: "GET" });
    return {
      ok: true,
      valeur: dossier.ues.flatMap((u) =>
        u.ecs.map((e) => ({ resultatEcId: e.resultatEcId, code: e.code, libelle: e.libelle })),
      ),
    };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function enregistrerReclamation(
  deliberationId: number,
  donnees: { inscriptionAnnuelleId: number; resultatEcId?: number; objet: string; motif: string },
): Promise<ResultatAction<ReclamationVue> | Echec> {
  if (!id.safeParse(donnees.inscriptionAnnuelleId).success) {
    return { ok: false, message: await texteServeur("deliberation.serveur.choisirEtudiant") };
  }
  if (!donnees.objet.trim() || !donnees.motif.trim()) {
    return {
      ok: false,
      message: await texteServeur("deliberation.serveur.objetMotifObligatoires"),
    };
  }
  const corps = {
    inscriptionAnnuelleId: donnees.inscriptionAnnuelleId,
    ...(donnees.resultatEcId ? { resultatEcId: donnees.resultatEcId } : {}),
    objet: donnees.objet.trim(),
    motif: donnees.motif.trim(),
  };
  try {
    const valeur = config.sessionFictive
      ? enregistrerReclamationFictive(deliberationId, corps)
      : await appelerApi<ReclamationVue>(`/deliberations/${deliberationId}/reclamations`, {
          methode: "POST",
          corps,
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function demanderReouverture(
  reclamationId: number,
  motif: string,
): Promise<ResultatAction<ReclamationVue> | Echec> {
  if (!motif.trim())
    return {
      ok: false,
      champ: "motif",
      message: await texteServeur("deliberation.serveur.motifObligatoire"),
    };
  try {
    const valeur = config.sessionFictive
      ? demanderReouvertureFictive(reclamationId, motif)
      : await appelerApi<ReclamationVue>(`/reclamations/${reclamationId}/demande-reouverture`, {
          methode: "POST",
          corps: { motif: motif.trim() },
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function autoriserReouverture(
  deliberationId: number,
  reclamationId: number,
  motif: string,
): Promise<ResultatAction<ReclamationVue> | Echec> {
  if (!motif.trim())
    return {
      ok: false,
      champ: "motif",
      message: await texteServeur("deliberation.serveur.motifObligatoire"),
    };
  try {
    const valeur = config.sessionFictive
      ? autoriserReouvertureFictive(deliberationId, reclamationId, motif)
      : await appelerApi<ReclamationVue>(`/deliberations/${deliberationId}/reouverture`, {
          methode: "POST",
          corps: { reclamationId, motif: motif.trim() },
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function cloturerReclamation(
  reclamationId: number,
  statut: "ACCEPTEE" | "REJETEE",
  issue: string,
): Promise<ResultatAction<ReclamationVue> | Echec> {
  if (!issue.trim())
    return {
      ok: false,
      champ: "motif",
      message: await texteServeur("deliberation.serveur.issueObligatoire"),
    };
  try {
    const valeur = config.sessionFictive
      ? cloturerReclamationFictive(reclamationId, statut, issue)
      : await appelerApi<ReclamationVue>(`/reclamations/${reclamationId}/cloture`, {
          methode: "POST",
          corps: { statut, issue: issue.trim() },
        });
    revalider();
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
