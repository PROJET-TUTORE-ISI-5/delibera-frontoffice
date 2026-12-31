"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { rechercherFictif } from "./fictif";
import { type ResultatsRecherche, LONGUEUR_MAX, LONGUEUR_MIN, RESULTATS_VIDES } from "./types";

export type ResultatRecherche =
  { ok: true; valeur: ResultatsRecherche } | { ok: false; message: string };

const texte = z.string().max(LONGUEUR_MAX);

/**
 * Recherche globale (Ctrl+K, décision 0050 de l'API), dans l'école active. Les permissions sont
 * appliquées par l'API ; une erreur n'empêche pas la palette d'offrir les pages du menu.
 */
export async function rechercher(saisie: string): Promise<ResultatRecherche> {
  const lu = texte.safeParse(saisie);
  if (!lu.success) return { ok: true, valeur: RESULTATS_VIDES };
  const q = lu.data.trim();
  if (q.length < LONGUEUR_MIN) return { ok: true, valeur: RESULTATS_VIDES };
  try {
    if (config.sessionFictive) return { ok: true, valeur: rechercherFictif(q) };
    return {
      ok: true,
      valeur: await appelerApi<ResultatsRecherche>("/recherche", { parametres: { q } }),
    };
  } catch {
    return { ok: false, message: (await getTranslations("recherche"))("echec") };
  }
}
