import { api } from "@/lib/api/client";

import { analyserFictif, validerFictif } from "./fictif";
import type {
  ApercuImport,
  DonneesValidation,
  FormatModele,
  RapportImport,
  TypeDonnees,
} from "./types";

/**
 * Appels du navigateur (assistant d'import). Le fichier part en multipart par le relais, en flux
 * (AGENT.md : `api.televerser`) ; la validation suit le même chemin. En session fictive, le relais
 * n'atteint pas l'API : `fictif` fait jouer le module fictif à la place.
 */

/** Étapes 2 et 3 : téléverse le fichier et rend l'aperçu (rien n'est enregistré). */
export async function analyser(
  fichier: File,
  type: TypeDonnees,
  anneeId: number,
  fictif = false,
): Promise<ApercuImport> {
  if (fictif) return analyserFictif(fichier.name, type, anneeId);
  const formulaire = new FormData();
  formulaire.set("fichier", fichier);
  formulaire.set("type", type);
  formulaire.set("anneeId", String(anneeId));
  return api.televerser<ApercuImport>("/imports", formulaire);
}

/** Étape 4 : enregistre les lignes retenues et rend le rapport. */
export async function valider(
  id: number,
  donnees: DonneesValidation,
  fictif = false,
): Promise<RapportImport> {
  if (fictif) return validerFictif(id, donnees);
  return api.post<RapportImport>(`/imports/${id}/validation`, donnees);
}

/** Lien de téléchargement du modèle d'un type de données. */
export function urlModele(type: TypeDonnees, format: FormatModele = "XLSX"): string {
  return api.url(`/imports/modeles/${type}`, { format });
}
