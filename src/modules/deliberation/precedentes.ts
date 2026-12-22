import type { LigneStatistiques } from "@/modules/documents/types";

import type { DeliberationVue } from "./types";

/**
 * « Délibérations précédentes » (fiche 0013) : délibérations clôturées groupées par année, avec
 * délibérés et admis tirés des statistiques quand l'utilisateur y a accès.
 */

export type LignePrecedente = {
  deliberation: DeliberationVue;
  president: string | null;
  /** Nulle sans accès aux statistiques de cette délibération. */
  chiffres: Pick<LigneStatistiques, "deliberes" | "admis" | "tauxAdmission"> | null;
};

export type FiltresPrecedentes = {
  annee: string;
  cycle: string;
  president: string;
  recherche: string;
};

export const SANS_FILTRE: FiltresPrecedentes = {
  annee: "",
  cycle: "",
  president: "",
  recherche: "",
};

export function lignesPrecedentes(
  deliberations: readonly DeliberationVue[],
  parNiveau: readonly LigneStatistiques[] | null,
): LignePrecedente[] {
  return deliberations
    .filter((d) => d.statut === "CLOTUREE")
    .map((d) => {
      const s = parNiveau?.find((l) => l.deliberationId === d.id);
      return {
        deliberation: d,
        president: d.jury.find((m) => m.qualite === "PRESIDENT")?.nomComplet ?? null,
        chiffres: s
          ? { deliberes: s.deliberes, admis: s.admis, tauxAdmission: s.tauxAdmission }
          : null,
      };
    });
}

const normaliser = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function filtrer(
  lignes: readonly LignePrecedente[],
  f: FiltresPrecedentes,
): LignePrecedente[] {
  const q = normaliser(f.recherche.trim());
  return lignes.filter(
    ({ deliberation: d, president }) =>
      (!f.annee || d.anneeCode === f.annee) &&
      (!f.cycle || d.cycleLibelle === f.cycle) &&
      (!f.president || president === f.president) &&
      (!q || normaliser(`${d.niveauCode} ${d.cycleLibelle} ${president ?? ""}`).includes(q)),
  );
}

/** Groupes par année, la plus récente d'abord ; dans une année, par niveau (ordre de l'API). */
export function groupesParAnnee(
  lignes: readonly LignePrecedente[],
): { annee: string; lignes: LignePrecedente[]; deliberes: number | null }[] {
  const annees = [...new Set(lignes.map((l) => l.deliberation.anneeCode))].sort((a, b) =>
    b.localeCompare(a),
  );
  return annees.map((annee) => {
    const groupe = lignes.filter((l) => l.deliberation.anneeCode === annee);
    const connus = groupe.filter((l) => l.chiffres);
    return {
      annee,
      lignes: groupe,
      deliberes:
        connus.length === groupe.length
          ? connus.reduce((s, l) => s + (l.chiffres?.deliberes ?? 0), 0)
          : null,
    };
  });
}

/** Valeurs distinctes, triées, pour un filtre. */
export const valeurs = (liste: readonly (string | null)[]): string[] =>
  [...new Set(liste.filter((v): v is string => Boolean(v)))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
