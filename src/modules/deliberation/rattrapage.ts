import type { EtatLigneRattrapage, LigneRattrapage, SaisieRattrapage, StatutNote } from "./types";

/**
 * Logique de l'écran « Résultats de rattrapage » (décision 0032 de l'API) : lecture d'une saisie,
 * compteurs, onglets, recherche et notes à envoyer.
 */

export type OngletRattrapage = "toutes" | "a-saisir" | "saisies" | "signalees";

export const ONGLETS: { valeur: OngletRattrapage; libelle: string }[] = [
  { valeur: "toutes", libelle: "deliberation.ongletsRattrapage.toutes" },
  { valeur: "a-saisir", libelle: "deliberation.ongletsRattrapage.a-saisir" },
  { valeur: "saisies", libelle: "deliberation.ongletsRattrapage.saisies" },
  { valeur: "signalees", libelle: "deliberation.ongletsRattrapage.signalees" },
];

const ETATS_ONGLET: Record<OngletRattrapage, readonly EtatLigneRattrapage[] | null> = {
  toutes: null,
  "a-saisir": ["A_SAISIR"],
  saisies: ["SAISIE", "ABSENTE", "CONFIRMEE"],
  signalees: ["SIGNALEE"],
};

export function dansOnglet(ligne: LigneRattrapage, onglet: OngletRattrapage): boolean {
  const etats = ETATS_ONGLET[onglet];
  return etats === null || etats.includes(ligne.etat);
}

/** Saisie lue : vide (rien à envoyer), note valide, ou erreur à afficher sous le champ. */
export type SaisieLue =
  | { type: "vide" }
  | { type: "note"; valeur: number | null; statut: StatutNote }
  | { type: "erreur"; message: string };

const NOMBRE = /^\d{1,2}(?:[.,]\d{1,2})?$/;

/** « 11,5 », « 11.50 » ou « ABS » (absent). */
export function lireSaisie(texte: string): SaisieLue {
  const t = texte.trim();
  if (t === "" || t === "—") return { type: "vide" };
  if (t.toUpperCase() === "ABS") return { type: "note", valeur: null, statut: "ABSENT" };
  if (!NOMBRE.test(t)) {
    return { type: "erreur", message: "deliberation.rattrapage.noteSur20" };
  }
  const valeur = Number(t.replace(",", "."));
  if (valeur > 20) return { type: "erreur", message: "deliberation.rattrapage.horsBornes" };
  return { type: "note", valeur, statut: "PRESENT" };
}

/** Texte du champ pour la note enregistrée. */
export function texteInitial(ligne: LigneRattrapage): string {
  if (ligne.statut === "ABSENT" || ligne.statut === "ABSENT_JUSTIFIE") return "ABS";
  if (ligne.noteRattrapage === null) return "";
  return ligne.noteRattrapage.toFixed(2).replace(".", ",");
}

/** La saisie change-t-elle la note enregistrée ? */
function differe(ligne: LigneRattrapage, lue: Extract<SaisieLue, { type: "note" }>): boolean {
  if (lue.statut === "ABSENT") {
    return ligne.statut !== "ABSENT" && ligne.statut !== "ABSENT_JUSTIFIE";
  }
  return ligne.statut !== "PRESENT" || ligne.noteRattrapage !== lue.valeur;
}

/** Saisies en cours, par inscription pédagogique. */
export type Brouillon = Record<number, string>;

/**
 * Notes à envoyer et saisies invalides. Une saisie vide ou identique à la note enregistrée n'est
 * pas envoyée (l'API ne supprime pas une note).
 */
export function aEnvoyer(
  lignes: readonly LigneRattrapage[],
  brouillon: Brouillon,
): { notes: SaisieRattrapage[]; invalides: number } {
  const notes: SaisieRattrapage[] = [];
  let invalides = 0;
  for (const ligne of lignes) {
    const texte = brouillon[ligne.inscriptionPedagogiqueId];
    if (texte === undefined) continue;
    const lue = lireSaisie(texte);
    if (lue.type === "erreur") invalides++;
    else if (lue.type === "note" && differe(ligne, lue)) {
      notes.push({
        inscriptionPedagogiqueId: ligne.inscriptionPedagogiqueId,
        valeur: lue.valeur,
        statut: lue.statut,
      });
    }
  }
  return { notes, invalides };
}

export type Compteurs = {
  attendues: number;
  saisies: number;
  absences: number;
  aSaisir: number;
  signalees: number;
};

export function compteurs(lignes: readonly LigneRattrapage[]): Compteurs {
  const n = (...etats: EtatLigneRattrapage[]) =>
    lignes.filter((l) => etats.includes(l.etat)).length;
  return {
    attendues: lignes.length,
    saisies: n("SAISIE", "CONFIRMEE"),
    absences: n("ABSENTE"),
    aSaisir: n("A_SAISIR"),
    signalees: n("SIGNALEE"),
  };
}

export function nombreDansOnglet(
  lignes: readonly LigneRattrapage[],
  onglet: OngletRattrapage,
): number {
  return lignes.filter((l) => dansOnglet(l, onglet)).length;
}

const sansAccent = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Recherche sur le matricule, le nom, le prénom, le code et le libellé de l'EC. */
export function correspond(ligne: LigneRattrapage, recherche: string): boolean {
  const t = sansAccent(recherche.trim());
  if (!t) return true;
  return [ligne.matricule, ligne.nom, ligne.prenom, ligne.codeEC, ligne.libelleEC].some((c) =>
    sansAccent(c).includes(t),
  );
}

/** Badge d'état d'une ligne, saisie en cours comprise. */
export function badgeLigne(
  ligne: LigneRattrapage,
  texte: string | undefined,
): { libelle: string; variant: "green" | "orange" | "red" | "neutral" | "blue" | "violet" } {
  if (texte !== undefined) {
    const lue = lireSaisie(texte);
    if (lue.type === "erreur") return { libelle: lue.message, variant: "red" };
    if (lue.type === "note" && differe(ligne, lue)) {
      return { libelle: "deliberation.rattrapage.nonEnregistree", variant: "violet" };
    }
  }
  switch (ligne.etat) {
    case "A_SAISIR":
      return { libelle: "deliberation.rattrapage.aSaisir", variant: "orange" };
    case "ABSENTE":
      return { libelle: "deliberation.rattrapage.absent", variant: "neutral" };
    case "SIGNALEE":
      return { libelle: "deliberation.rattrapage.ecValide", variant: "blue" };
    case "CONFIRMEE":
      return { libelle: "deliberation.rattrapage.confirmee", variant: "green" };
    default:
      return {
        libelle:
          ligne.statut === "FRAUDE"
            ? "deliberation.rattrapage.fraude"
            : ligne.statut === "DISPENSE"
              ? "deliberation.rattrapage.dispense"
              : "deliberation.rattrapage.saisie",
        variant: "green",
      };
  }
}
