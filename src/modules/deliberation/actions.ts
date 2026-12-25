"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  creerDeliberationFictive,
  lancerPreDeliberationFictive,
  ouvrirSeanceFictive,
} from "./fictif";
import type { DeliberationVue, RapportPreDeliberation, ResultatAction } from "./types";

/**
 * Server Functions de M7 (lot 1 : CU04 et ouverture de séance). L'API décide de tout :
 * permission sur le niveau (A8), statut, jury ; la session fictive lève les mêmes erreurs.
 */

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  ANNEE_NON_OUVERTE: "L’année choisie n’est pas ouverte.",
  DELIBERATION_EXISTANTE: "Une délibération existe déjà pour cette année et ce niveau.",
  AUCUN_PARAMETRE_ACTIF:
    "Aucun jeu de paramètres actif ne couvre ce niveau : activez-en un dans « Paramètres de délibération ».",
  JURY_INVALIDE: "Le jury n’est pas constitué : un président et au moins un membre.",
  PRE_DELIBERATION_A_RELANCER:
    "Les paramètres ou les règles de passage ont changé depuis la pré-délibération : relancez-la avant d’ouvrir la séance.",
  DELIBERATION_NON_MODIFIABLE: "La délibération est clôturée : elle ne se modifie plus.",
  RESSOURCE_INTROUVABLE: "Cette délibération n’existe plus.",
};

function echec(erreur: unknown): Extract<ResultatAction, { ok: false }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  const message =
    (erreur.code && MESSAGES[erreur.code]) ??
    (erreur.code === "TRANSITION_INTERDITE" ? erreur.probleme.detail : undefined) ??
    erreur.messageUtilisateur;
  return { ok: false, message, code: erreur.code ?? undefined };
}

const identifiant = z.number().int().positive();

export async function creerDeliberation(
  anneeId: number,
  niveauId: number,
): Promise<ResultatAction<DeliberationVue>> {
  if (!identifiant.safeParse(anneeId).success || !identifiant.safeParse(niveauId).success) {
    return { ok: false, message: "Choisissez l’année et le niveau." };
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
  if (!identifiant.safeParse(id).success) return { ok: false, message: "Délibération inconnue." };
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
  if (!identifiant.safeParse(id).success) return { ok: false, message: "Délibération inconnue." };
  try {
    const valeur = config.sessionFictive
      ? ouvrirSeanceFictive(id)
      : await appelerApi<DeliberationVue>(`/deliberations/${id}/seance`, { methode: "POST" });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
