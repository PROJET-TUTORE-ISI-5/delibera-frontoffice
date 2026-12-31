"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  creerDeliberationFictive,
  lancerPreDeliberationFictive,
  ouvrirSeanceFictive,
} from "./fictif";
import { exigerControlesFictifs } from "./fictif-controles";
import type { DeliberationVue, RapportPreDeliberation, ResultatAction } from "./types";

/**
 * Server Functions de M7 (lot 1 : CU04 et ouverture de séance). L'API décide de tout :
 * permission sur le niveau (A8), statut, jury ; la session fictive lève les mêmes erreurs.
 */

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  ANNEE_NON_OUVERTE: "deliberation.serveur.anneeNonOuverte",
  DELIBERATION_EXISTANTE: "deliberation.serveur.deliberationExistante",
  AUCUN_PARAMETRE_ACTIF: "deliberation.serveur.aucunParametreActif",
  JURY_INVALIDE: "deliberation.serveur.juryInvalide",
  PRE_DELIBERATION_A_RELANCER: "deliberation.serveur.preDeliberationARelancer",
  NOTES_SIGNALEES: "deliberation.serveur.notesSignalees",
  DELIBERATION_NON_MODIFIABLE: "deliberation.serveur.clotureeNonModifiable",
  RESSOURCE_INTROUVABLE: "deliberation.serveur.deliberationIntrouvable",
};

async function echec(erreur: unknown): Promise<Extract<ResultatAction, { ok: false }>> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const cle = erreur.code ? MESSAGES[erreur.code] : undefined;
  const message = cle
    ? await texteServeur(cle)
    : ((erreur.code === "TRANSITION_INTERDITE" ? erreur.probleme.detail : undefined) ??
      (await messageErreurApi(erreur, erreur.messageUtilisateur)));
  return { ok: false, message, code: erreur.code ?? undefined };
}

const identifiant = z.number().int().positive();

export async function creerDeliberation(
  anneeId: number,
  niveauId: number,
): Promise<ResultatAction<DeliberationVue>> {
  if (!identifiant.safeParse(anneeId).success || !identifiant.safeParse(niveauId).success) {
    return { ok: false, message: await texteServeur("deliberation.serveur.choisirAnneeNiveau") };
  }
  try {
    const valeur = config.sessionFictive
      ? creerDeliberationFictive(anneeId, niveauId)
      : await appelerApi<DeliberationVue>("/deliberations", {
          methode: "POST",
          corps: { anneeId, niveauId },
        });
    revalidatePath(ROUTES.deliberations);
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function lancerPreDeliberation(
  id: number,
): Promise<ResultatAction<RapportPreDeliberation>> {
  if (!identifiant.safeParse(id).success)
    return { ok: false, message: await texteServeur("deliberation.serveur.deliberationInconnue") };
  try {
    const valeur = config.sessionFictive
      ? lancerPreDeliberationFictive(id)
      : await appelerApi<RapportPreDeliberation>(`/deliberations/${id}/pre-deliberation`, {
          methode: "POST",
        });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function ouvrirSeance(id: number): Promise<ResultatAction<DeliberationVue>> {
  if (!identifiant.safeParse(id).success)
    return { ok: false, message: await texteServeur("deliberation.serveur.deliberationInconnue") };
  try {
    if (config.sessionFictive) exigerControlesFictifs(id, "NOTES_SIGNALEES");
    const valeur = config.sessionFictive
      ? ouvrirSeanceFictive(id)
      : await appelerApi<DeliberationVue>(`/deliberations/${id}/seance`, { methode: "POST" });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
