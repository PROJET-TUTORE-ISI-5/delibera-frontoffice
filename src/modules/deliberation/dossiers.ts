import type { SituationVue } from "./types";

/**
 * Onglets de la liste des dossiers (maquette « Dossiers étudiants – cas critiques ») : tous, cas
 * critiques, non statués.
 */
export type VueDossiers = "tous" | "critiques" | "non-statues";

/**
 * Cas critique : la proposition est « À délibérer » (CU05), entre le seuil limite et le seuil. Il
 * le reste après la décision du jury, comme sur la maquette.
 */
export const estCasCritique = (s: SituationVue) => s.etatPropose === "A_DELIBERER";

/** Le jury n'a pas encore statué sur cette version. */
export const estNonStatue = (s: SituationVue) => s.etatDecide === null;

export function dansVue(s: SituationVue, vue: VueDossiers): boolean {
  switch (vue) {
    case "critiques":
      return estCasCritique(s);
    case "non-statues":
      return estNonStatue(s);
    default:
      return true;
  }
}

export type AlerteDossier = { libelle: string; variant: "orange" | "blue" };

/** Alertes d'une ligne : cas critique, notes manquantes. */
export function alertes(s: SituationVue): AlerteDossier[] {
  return [
    ...(estCasCritique(s)
      ? [{ libelle: "deliberation.alertes.casCritique", variant: "orange" as const }]
      : []),
    ...(s.incomplete
      ? [{ libelle: "deliberation.alertes.notesManquantes", variant: "blue" as const }]
      : []),
  ];
}
