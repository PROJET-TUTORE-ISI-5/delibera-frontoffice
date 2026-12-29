import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import type { AnneeEtudiant, DetteEtudiant, MoiEtudiant, ReclamationEtudiant } from "./types";

/** Espace étudiant en session fictive : une étudiante, deux années, une réclamation traitée. */

export const MOI_ETUDIANT_FICTIF: MoiEtudiant = {
  etudiantId: 1,
  matricule: "FX25-0101",
  nom: "Abena",
  prenom: "Alice",
  ecole: { nom: "École d'exemple", sigle: "ECO", code: "ECO" },
};

const dans = (jours: number) =>
  new Date(Date.now() + jours * 86_400_000).toISOString().slice(0, 10);

export function parcoursFictif(): AnneeEtudiant[] {
  return [
    {
      inscriptionAnnuelleId: 12,
      annee: "2026-2027",
      niveau: "ING2",
      niveauLibelle: "Ingénieur 2",
      filiere: "GI",
      publication: "NON_PUBLIE",
      resultat: null,
    },
    {
      inscriptionAnnuelleId: 11,
      annee: "2025-2026",
      niveau: "ING1",
      niveauLibelle: "Ingénieur 1",
      filiere: null,
      publication: "PUBLIE",
      resultat: {
        deliberationId: 1,
        situationId: 101,
        etat: "SOUS_CONDITION",
        creditsAnnuels: 54,
        creditsCumules: 54,
        moyenne: 12.4,
        datePublication: dans(-3),
        finDelaiReclamation: dans(4),
        reclamationPossible: true,
        ecs: [
          {
            resultatEcId: 1001,
            code: "INF101",
            libelle: "Algorithmique",
            credits: 6,
            creditsAcquis: 6,
            note: 14.5,
          },
          {
            resultatEcId: 1002,
            code: "MAT101",
            libelle: "Analyse",
            credits: 6,
            creditsAcquis: 0,
            note: 8.25,
          },
          {
            resultatEcId: 1003,
            code: "PHY101",
            libelle: "Physique",
            credits: 4,
            creditsAcquis: 4,
            note: 11,
          },
        ],
      },
    },
  ];
}

export function dettesFictives(): DetteEtudiant[] {
  return [
    {
      ec: "MAT101",
      libelle: "Analyse",
      credits: 6,
      niveauOrigine: "ING1",
      anneeOrigine: "2025-2026",
    },
  ];
}

const RECLAMATIONS: ReclamationEtudiant[] = [];

export function reclamationsFictives(): ReclamationEtudiant[] {
  return structuredClone(RECLAMATIONS);
}

export function deposerFictif(
  situationId: number,
  resultatEcId: number | undefined,
  objet: string,
  motif: string,
): ReclamationEtudiant {
  const annee = parcoursFictif().find((a) => a.resultat?.situationId === situationId);
  if (!annee?.resultat) {
    throw new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE", detail: "Année inconnue." });
  }
  const ec = annee.resultat.ecs.find((e) => e.resultatEcId === resultatEcId);
  const r: ReclamationEtudiant = {
    id: RECLAMATIONS.length + 1,
    numero: `REC-${String(RECLAMATIONS.length + 1).padStart(4, "0")}`,
    annee: annee.annee,
    niveau: annee.niveau,
    ec: ec?.code ?? null,
    objet,
    motif,
    dateDepot: dans(0),
    statut: "RECUE",
    issue: null,
    dateCloture: null,
  };
  RECLAMATIONS.unshift(r);
  return structuredClone(r);
}

export function reinitialiserEtudiantFictif(): void {
  RECLAMATIONS.length = 0;
}
