import type { QualiteJury } from "@/lib/permissions";

import type { EtatDecision, StatutDeliberation } from "./types";

/*
 * Les libellés des tables sont des clés du catalogue (décision 0019) : les afficher avec
 * `useTexte()` (ou `lireTexte()` dans un Server Component asynchrone).
 */

export const STATUTS: Record<
  StatutDeliberation,
  { libelle: string; variant: "neutral" | "blue" | "orange" | "green" | "violet" }
> = {
  EN_PREPARATION: { libelle: "deliberation.statuts.EN_PREPARATION", variant: "neutral" },
  PRE_DELIBEREE: { libelle: "deliberation.statuts.PRE_DELIBEREE", variant: "blue" },
  EN_SEANCE: { libelle: "deliberation.statuts.EN_SEANCE", variant: "orange" },
  CLOTUREE: { libelle: "deliberation.statuts.CLOTUREE", variant: "green" },
  ROUVERTE: { libelle: "deliberation.statuts.ROUVERTE", variant: "violet" },
};

/** Clé du libellé d'un état de décision (à traduire, `useTexte`). */
export function libelleEtat(etat: EtatDecision): string {
  return `ui.decisions.${etat}`;
}

/** Clés des qualités au jury (à traduire, `useTexte`). */
export const QUALITES: Record<QualiteJury, string> = {
  PRESIDENT: "deliberation.qualites.PRESIDENT",
  MEMBRE: "deliberation.qualites.MEMBRE",
};

/** « Ing 1 · 2026-2027 ». */
export function intitule(d: { niveauCode: string; anneeCode: string }): string {
  return `${d.niveauCode} · ${d.anneeCode}`;
}

/** Statuts où le jury peut encore statuer, relever ou recalculer. */
export function estOuverteAuJury(statut: StatutDeliberation): boolean {
  return statut === "EN_SEANCE" || statut === "ROUVERTE";
}

/** Tableau de bord d'une délibération. */
export function cheminDeliberation(id: number): `/deliberations/${number}` {
  return `/deliberations/${id}`;
}

/** Réclamations d'une délibération (CU14). */
export function cheminReclamations(id: number): `/deliberations/${number}/reclamations` {
  return `/deliberations/${id}/reclamations`;
}

/** Résultats de rattrapage d'une délibération (CU07). */
export function cheminRattrapage(id: number): `/deliberations/${number}/rattrapage` {
  return `/deliberations/${id}/rattrapage`;
}

/** Dossier d'un étudiant : une version de sa situation. */
export function cheminDossier(
  deliberationId: number,
  situationId: number,
): `/deliberations/${number}/dossiers/${number}` {
  return `/deliberations/${deliberationId}/dossiers/${situationId}`;
}

/** Note sur 20 à la française (« 8,50 »). */
export function note(valeur: number | null | undefined): string {
  return valeur === null || valeur === undefined ? "—" : valeur.toFixed(2).replace(".", ",");
}
