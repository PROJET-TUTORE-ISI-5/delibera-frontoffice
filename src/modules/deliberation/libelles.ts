import { DECISION_STATES } from "@/components/ui/badge";
import type { QualiteJury } from "@/lib/permissions";

import type { EtatDecision, StatutDeliberation } from "./types";

export const STATUTS: Record<
  StatutDeliberation,
  { libelle: string; variant: "neutral" | "blue" | "orange" | "green" | "violet" }
> = {
  EN_PREPARATION: { libelle: "En préparation", variant: "neutral" },
  PRE_DELIBEREE: { libelle: "Pré-délibérée", variant: "blue" },
  EN_SEANCE: { libelle: "En séance", variant: "orange" },
  CLOTUREE: { libelle: "Clôturée", variant: "green" },
  ROUVERTE: { libelle: "Rouverte", variant: "violet" },
};

export function libelleEtat(etat: EtatDecision): string {
  return DECISION_STATES[etat].label;
}

export const QUALITES: Record<QualiteJury, string> = {
  PRESIDENT: "Président du jury",
  MEMBRE: "Membre du jury",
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
