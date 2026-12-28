import { cleMessage } from "@/i18n/cles";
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
  A_CONSTITUER: {
    libelle: "deliberation.etatsJury.A_CONSTITUER",
    variant: "red",
    onglet: "A_COMPLETER",
  },
  COMPTE_INACTIF: {
    libelle: "deliberation.etatsJury.COMPTE_INACTIF",
    variant: "red",
    onglet: "A_COMPLETER",
  },
  SANS_PRESIDENT: {
    libelle: "deliberation.etatsJury.SANS_PRESIDENT",
    variant: "red",
    onglet: "A_COMPLETER",
  },
  SANS_MEMBRE: {
    libelle: "deliberation.etatsJury.SANS_MEMBRE",
    variant: "red",
    onglet: "A_COMPLETER",
  },
  COMPLET: { libelle: "deliberation.etatsJury.COMPLET", variant: "green", onglet: "COMPLETS" },
  FIGE: { libelle: "deliberation.etatsJury.FIGE", variant: "neutral", onglet: "FIGES" },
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

/** Clé du libellé de l'état : « 1 compte inactif », « 2 comptes inactifs » (à traduire, `useTexte`). */
export function libelleEtatJury(etat: EtatJury, d: Pick<DeliberationVue, "jury">): string {
  if (etat !== "COMPTE_INACTIF") return ETATS_JURY[etat].libelle;
  return cleMessage("deliberation.etatsJury.comptesInactifs", { n: comptesInactifs(d) });
}

/** Action vers la page du jury ; libellé : `deliberation.actionsJury.<action>`. */
/** Clé du catalogue (`deliberation.actionsJury.*`) de l'action proposée pour le jury. */
export function actionJury(etat: EtatJury): `deliberation.actionsJury.${ActionJury}` {
  const action: ActionJury =
    etat === "A_CONSTITUER"
      ? "constituer"
      : etat === "COMPTE_INACTIF"
        ? "corriger"
        : etat === "FIGE"
          ? "voir"
          : etat === "COMPLET"
            ? "modifier"
            : "completer";
  return `deliberation.actionsJury.${action}`;
}

type ActionJury = "constituer" | "corriger" | "completer" | "modifier" | "voir";

export function dansOnglet(etat: EtatJury, onglet: OngletJurys): boolean {
  return onglet === "TOUTES" || ETATS_JURY[etat].onglet === onglet;
}
