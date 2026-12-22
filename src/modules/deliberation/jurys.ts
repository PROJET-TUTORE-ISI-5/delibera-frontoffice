import type { DeliberationVue } from "./types";

/**
 * « Composition des jurys » (fiche 0013) : état du jury de chaque délibération, déduit de la liste
 * de l'API. L'API n'indique pas si un compte désigné est devenu inactif : pas d'état pour ce cas.
 */

export type EtatJury = "A_CONSTITUER" | "SANS_PRESIDENT" | "SANS_MEMBRE" | "COMPLET" | "FIGE";

/** Onglets : à compléter (à constituer, sans président, sans membre), complets, figés. */
export type OngletJurys = "TOUTES" | "A_COMPLETER" | "COMPLETS" | "FIGES";

export const ETATS_JURY: Record<
  EtatJury,
  { libelle: string; variant: "red" | "green" | "neutral"; onglet: Exclude<OngletJurys, "TOUTES"> }
> = {
  A_CONSTITUER: { libelle: "À constituer", variant: "red", onglet: "A_COMPLETER" },
  SANS_PRESIDENT: { libelle: "Sans président", variant: "red", onglet: "A_COMPLETER" },
  SANS_MEMBRE: { libelle: "Sans membre", variant: "red", onglet: "A_COMPLETER" },
  COMPLET: { libelle: "Complet", variant: "green", onglet: "COMPLETS" },
  FIGE: { libelle: "Complet · figé", variant: "neutral", onglet: "FIGES" },
};

/** La composition se fige à la clôture (l'API refuse ensuite de la remplacer). */
export function etatJury(d: Pick<DeliberationVue, "jury" | "statut">): EtatJury {
  if (d.jury.length === 0) return "A_CONSTITUER";
  if (!d.jury.some((m) => m.qualite === "PRESIDENT")) return "SANS_PRESIDENT";
  if (!d.jury.some((m) => m.qualite === "MEMBRE")) return "SANS_MEMBRE";
  return d.statut === "CLOTUREE" ? "FIGE" : "COMPLET";
}

/** Libellé de l'action vers la page du jury. */
export function actionJury(etat: EtatJury): "Constituer" | "Compléter" | "Modifier" | "Voir" {
  if (etat === "A_CONSTITUER") return "Constituer";
  if (etat === "FIGE") return "Voir";
  return etat === "COMPLET" ? "Modifier" : "Compléter";
}

export function dansOnglet(etat: EtatJury, onglet: OngletJurys): boolean {
  return onglet === "TOUTES" || ETATS_JURY[etat].onglet === onglet;
}
