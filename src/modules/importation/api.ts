import { api } from "@/lib/api/client";

import { analyserFictif, corrigerFictif, lignesFictives, validerFictif } from "./fictif";
import type {
  ApercuImport,
  CorrectionSaisie,
  DonneesValidation,
  FormatModele,
  PageLignes,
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

/** « colonne:en-tête » pour chaque colonne de la correspondance choisie. */
function entreesCorrespondance(correspondance: Record<string, string>): string[] {
  return Object.entries(correspondance).map(([colonne, entete]) => `${colonne}:${entete}`);
}

/**
 * Étape 3 : lignes de l'aperçu, corrections appliquées, avec leurs anomalies (décision 0049 de
 * l'API). `correspondance` vide : celle proposée par l'aperçu.
 */
export async function lireLignes(
  id: number,
  options: { page: number; anomalies: boolean; correspondance: Record<string, string> },
  fictif = false,
): Promise<PageLignes> {
  if (fictif) return lignesFictives(id, options.page, options.anomalies);
  return api.get<PageLignes>(`/imports/${id}/lignes`, {
    page: options.page,
    size: 50,
    anomalies: options.anomalies,
    correspondance: entreesCorrespondance(options.correspondance),
  });
}

/** Étape 3 : corrige des cellules et rend l'aperçu recontrôlé (décision 0049 de l'API). */
export async function corriger(
  id: number,
  corrections: CorrectionSaisie[],
  correspondance: Record<string, string>,
  fictif = false,
): Promise<ApercuImport> {
  if (fictif) return corrigerFictif(id, corrections);
  return api.patch<ApercuImport>(`/imports/${id}/lignes`, { corrections, correspondance });
}

/** Lien de téléchargement du modèle d'un type de données. */
export function urlModele(type: TypeDonnees, format: FormatModele = "XLSX"): string {
  return api.url(`/imports/modeles/${type}`, { format });
}
