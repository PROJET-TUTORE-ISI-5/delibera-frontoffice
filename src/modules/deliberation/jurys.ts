import type { DeliberationVue } from "./types";

/**
 * « Composition des jurys » (fiche 0013) : état du jury de chaque délibération, déduit de la liste
 * de l'API, y compris les comptes désignés devenus inactifs (`compteActif`, décision 0030).
 */

export type EtatJury =
  "A_CONSTITUER" | "COMPTE_INACTIF" | "SANS_PRESIDENT" | "SANS_MEMBRE" | "COMPLET" | "FIGE";

/** Onglets : à compléter (à constituer, sans président, sans membre), complets, figés. */
export type OngletJurys = "TOUTES" | "A_COMPLETER" | "COMPLETS" | "FIGES";

export const ETATS_JURY: Record<
  EtatJury,
  { libelle: string; variant: "red" | "green" | "neutral"; onglet: Exclude<OngletJurys, "TOUTES"> }
> = {
  A_CONSTITUER: { libelle: "À constituer", variant: "red", onglet: "A_COMPLETER" },
  COMPTE_INACTIF: { libelle: "Compte inactif", variant: "red", onglet: "A_COMPLETER" },
  SANS_PRESIDENT: { libelle: "Sans président", variant: "red", onglet: "A_COMPLETER" },
  SANS_MEMBRE: { libelle: "Sans membre", variant: "red", onglet: "A_COMPLETER" },
  COMPLET: { libelle: "Complet", variant: "green", onglet: "COMPLETS" },
  FIGE: { libelle: "Complet · figé", variant: "neutral", onglet: "FIGES" },
};

/**
 * La composition se fige à la clôture (l'API refuse ensuite de la remplacer) : un compte devenu
 * inactif ne compte plus. Avant, il faut remplacer la personne : l'API refuse un jury qui la garde.
 */
export function etatJury(d: Pick<DeliberationVue, "jury" | "statut">): EtatJury {
  if (d.jury.length === 0) return "A_CONSTITUER";
  if (d.statut !== "CLOTUREE" && comptesInactifs(d) > 0) return "COMPTE_INACTIF";
  if (!d.jury.some((m) => m.qualite === "PRESIDENT")) return "SANS_PRESIDENT";
  if (!d.jury.some((m) => m.qualite === "MEMBRE")) return "SANS_MEMBRE";
  return d.statut === "CLOTUREE" ? "FIGE" : "COMPLET";
}

export function comptesInactifs(d: Pick<DeliberationVue, "jury">): number {
  return d.jury.filter((m) => !m.compteActif).length;
}

/** Libellé de l'état : « 1 compte inactif », « 2 comptes inactifs ». */
export function libelleEtatJury(etat: EtatJury, d: Pick<DeliberationVue, "jury">): string {
  if (etat !== "COMPTE_INACTIF") return ETATS_JURY[etat].libelle;
  const n = comptesInactifs(d);
  return n > 1 ? `${n} comptes inactifs` : "1 compte inactif";
}

/** Libellé de l'action vers la page du jury. */
export function actionJury(
  etat: EtatJury,
): "Constituer" | "Corriger" | "Compléter" | "Modifier" | "Voir" {
  if (etat === "A_CONSTITUER") return "Constituer";
  if (etat === "COMPTE_INACTIF") return "Corriger";
  if (etat === "FIGE") return "Voir";
  return etat === "COMPLET" ? "Modifier" : "Compléter";
}

export function dansOnglet(etat: EtatJury, onglet: OngletJurys): boolean {
  return onglet === "TOUTES" || ETATS_JURY[etat].onglet === onglet;
}
