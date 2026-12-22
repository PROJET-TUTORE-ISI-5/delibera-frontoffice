import type { EtatDecision } from "@/modules/deliberation/types";

import type { FiltresStatistiques, LigneStatistiques, VueStatistiques } from "./types";

/**
 * Outils purs de l'écran Statistiques (CU10). Les regroupements par année et par filière
 * additionnent les lignes de l'API et appliquent sa formule du taux (admis / délibérés).
 */

const CLES_FILTRES = ["anneeId", "niveauId", "filiereId"] as const;

/** Filtres lus dans l'URL ; une valeur qui n'est pas un identifiant est ignorée. */
export function lireFiltres(
  recherche: Record<string, string | string[] | undefined>,
): FiltresStatistiques {
  const filtres: FiltresStatistiques = {};
  for (const cle of CLES_FILTRES) {
    const brut = recherche[cle];
    const n = Number(Array.isArray(brut) ? brut[0] : brut);
    if (Number.isInteger(n) && n > 0) filtres[cle] = n;
  }
  return filtres;
}

/** Onglet lu dans l'URL (`?vue=rattrapage`) ; la vue d'ensemble par défaut. */
export function lireVue(recherche: Record<string, string | string[] | undefined>): VueStatistiques {
  const brut = recherche.vue;
  const v = Array.isArray(brut) ? brut[0] : brut;
  return v === "rattrapage" || v === "jury" ? v : "ensemble";
}

/** Chaîne de recherche (« ?anneeId=1&vue=jury ») des filtres et de l'onglet, vide sans rien. */
export function versRecherche(
  filtres: FiltresStatistiques,
  vue: VueStatistiques = "ensemble",
): string {
  const p = new URLSearchParams();
  for (const cle of CLES_FILTRES) {
    const v = filtres[cle];
    if (v !== undefined) p.set(cle, String(v));
  }
  if (vue !== "ensemble") p.set("vue", vue);
  const texte = p.toString();
  return texte ? `?${texte}` : "";
}

/** Taux d'admission de l'API : pourcentage à une décimale, arrondi au plus proche ; nul sans délibéré. */
export function taux(admis: number, deliberes: number): number | null {
  return deliberes === 0 ? null : Math.round((admis * 1000) / deliberes) / 10;
}

/** Effectif d'un état dans une ligne. */
export const nombre = (ligne: LigneStatistiques, etat: EtatDecision): number =>
  ligne.repartition[etat] ?? 0;

/** Part d'un effectif dans les délibérés, en pourcentage à une décimale. */
export const part = (n: number, deliberes: number): number | null => taux(n, deliberes);

export type Cumul = {
  effectif: number;
  deliberes: number;
  admis: number;
  tauxAdmission: number | null;
  provisoire: boolean;
};

function cumuler(lignes: readonly LigneStatistiques[]): Cumul {
  const effectif = lignes.reduce((s, l) => s + l.effectif, 0);
  const deliberes = lignes.reduce((s, l) => s + l.deliberes, 0);
  const admis = lignes.reduce((s, l) => s + l.admis, 0);
  return {
    effectif,
    deliberes,
    admis,
    tauxAdmission: taux(admis, deliberes),
    provisoire: lignes.some((l) => l.provisoire),
  };
}

/** Taux d'admission par année académique, de la plus ancienne à la plus récente. */
export function parAnnee(parNiveau: readonly LigneStatistiques[]): (Cumul & { annee: string })[] {
  const groupes = new Map<string, LigneStatistiques[]>();
  for (const l of parNiveau) {
    const annee = l.annee ?? "";
    groupes.set(annee, [...(groupes.get(annee) ?? []), l]);
  }
  return [...groupes]
    .map(([annee, lignes]) => ({ annee, ...cumuler(lignes) }))
    .sort((a, b) => a.annee.localeCompare(b.annee));
}

/** Synthèse par filière (toutes délibérations confondues), dans l'ordre des codes. */
export function parFiliere(
  lignes: readonly LigneStatistiques[],
): (Cumul & { filiere: string | null; niveaux: string[] })[] {
  const groupes = new Map<string, LigneStatistiques[]>();
  for (const l of lignes) {
    const cle = l.filiere ?? "";
    groupes.set(cle, [...(groupes.get(cle) ?? []), l]);
  }
  return [...groupes]
    .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)))
    .map(([cle, groupe]) => ({
      filiere: cle || null,
      niveaux: [...new Set(groupe.map((l) => l.niveau ?? ""))].filter(Boolean),
      ...cumuler(groupe),
    }));
}
