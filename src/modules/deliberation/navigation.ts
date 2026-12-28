import type { DesignationJury } from "@/lib/permissions";

import { cheminDeliberation, cheminRattrapage, cheminReclamations } from "./libelles";
import type { DeliberationVue, StatutDeliberation } from "./types";

/**
 * Sélecteur de délibération de la barre latérale (fiche 0013) : la délibération choisie est celle
 * de la page ouverte (/deliberations/[id]/…) ; rien n'est mémorisé.
 */

/** Une délibération proposée par le sélecteur. */
export type EntreeSelecteur = {
  id: number;
  niveauCode: string;
  cycleLibelle: string;
  anneeCode: string;
  statut: StatutDeliberation;
  /** L'utilisateur est membre de son jury. */
  membre: boolean;
  /** L'utilisateur préside son jury. */
  president: boolean;
};

/** Droits de l'utilisateur qui ne dépendent pas de la délibération (rôles). */
export type DroitsSelecteur = {
  documents: boolean;
  reclamations: boolean;
  jury: boolean;
  /** RATTRAPAGE_SAISIR ou DOSSIER_CONSULTER (décision 0032 de l'API). */
  rattrapage: boolean;
};

export function entreesSelecteur(
  deliberations: readonly DeliberationVue[],
  jurys: readonly DesignationJury[],
): EntreeSelecteur[] {
  return deliberations.map((d) => {
    const designation = jurys.find((j) => j.deliberationId === d.id);
    return {
      id: d.id,
      niveauCode: d.niveauCode,
      cycleLibelle: d.cycleLibelle,
      anneeCode: d.anneeCode,
      statut: d.statut,
      membre: designation !== undefined,
      president: designation?.qualite === "PRESIDENT",
    };
  });
}

/** Délibérations groupées par année, la plus récente d'abord (ordre de l'API conservé). */
export function parAnnee(
  entrees: readonly EntreeSelecteur[],
): { annee: string; entrees: EntreeSelecteur[] }[] {
  const groupes: { annee: string; entrees: EntreeSelecteur[] }[] = [];
  for (const e of entrees) {
    const groupe = groupes.find((g) => g.annee === e.anneeCode);
    if (groupe) groupe.entrees.push(e);
    else groupes.push({ annee: e.anneeCode, entrees: [e] });
  }
  return groupes.sort((a, b) => b.annee.localeCompare(a.annee));
}

const MOTIF = /^\/deliberations\/(\d+)(?:\/([^/]+))?/;

/** Identifiant de la délibération de la page ouverte, sinon `undefined`. */
export function deliberationDuChemin(chemin: string): number | undefined {
  const id = Number(MOTIF.exec(chemin)?.[1]);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** Pages d'une délibération qui ont un sens pour une autre délibération. */
const SOUS_PAGES = ["rattrapage", "proces-verbaux", "reclamations", "jury"];

/**
 * Adresse après un changement de délibération : la même page pour la nouvelle délibération
 * (rattrapage, procès-verbaux, réclamations, jury), sinon son tableau de bord (un dossier n'existe que dans
 * sa délibération).
 */
export function cheminApresChangement(chemin: string, id: number): string {
  const sousPage = MOTIF.exec(chemin)?.[2];
  return sousPage && SOUS_PAGES.includes(sousPage)
    ? `${cheminDeliberation(id)}/${sousPage}`
    : cheminDeliberation(id);
}

export type LienDeliberation = {
  cle: "suivi" | "rattrapage" | "proces-verbaux" | "reclamations" | "jury";
  /** Clé du catalogue (à traduire, `useTexte`). */
  libelle: string;
  href: string;
};

/** Liens de la délibération choisie, selon son statut et les droits de l'utilisateur. */
export function liensDeliberation(e: EntreeSelecteur, droits: DroitsSelecteur): LienDeliberation[] {
  const liens: LienDeliberation[] = [
    { cle: "suivi", libelle: "deliberation.liens.suivi", href: cheminDeliberation(e.id) },
  ];
  if (droits.rattrapage || e.membre) {
    liens.push({
      cle: "rattrapage",
      libelle: "deliberation.liens.rattrapage",
      href: cheminRattrapage(e.id),
    });
  }
  if ((droits.documents || e.membre) && e.statut !== "EN_PREPARATION") {
    liens.push({
      cle: "proces-verbaux",
      libelle: "deliberation.liens.proces-verbaux",
      href: `${cheminDeliberation(e.id)}/proces-verbaux`,
    });
  }
  if (
    (droits.reclamations || e.president) &&
    (e.statut === "CLOTUREE" || e.statut === "ROUVERTE")
  ) {
    liens.push({
      cle: "reclamations",
      libelle: "deliberation.liens.reclamations",
      href: cheminReclamations(e.id),
    });
  }
  if (droits.jury)
    liens.push({
      cle: "jury",
      libelle: "deliberation.liens.jury",
      href: `${cheminDeliberation(e.id)}/jury`,
    });
  return liens;
}
