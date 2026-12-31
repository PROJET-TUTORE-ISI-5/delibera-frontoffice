import type { StatutDeliberation, StatutReclamation } from "@/modules/deliberation/types";
import type { StatutCompte } from "@/modules/securite/utilisateurs/types";

/**
 * Recherche globale (GET /api/v1/recherche, décision 0050 de l'API) : au plus 5 résultats par
 * rubrique ; une rubrique sans permission reste vide.
 */
export type ResultatsRecherche = {
  etudiants: EtudiantTrouve[];
  deliberations: DeliberationTrouvee[];
  comptes: CompteTrouve[];
  reclamations: ReclamationTrouvee[];
};

export type EtudiantTrouve = {
  id: number;
  matricule: string;
  nomComplet: string;
  /** Dossier le plus récent parmi les délibérations visibles ; null sans dossier. */
  deliberationId: number | null;
  situationId: number | null;
  anneeCode: string | null;
  niveauCode: string | null;
};

export type DeliberationTrouvee = {
  id: number;
  anneeCode: string;
  niveauCode: string;
  cycleLibelle: string;
  statut: StatutDeliberation;
};

export type CompteTrouve = { id: number; nomComplet: string; email: string; statut: StatutCompte };

export type ReclamationTrouvee = {
  id: number;
  numero: string;
  deliberationId: number;
  matricule: string;
  nomComplet: string;
  statut: StatutReclamation;
  anneeCode: string;
  niveauCode: string;
};

export const RESULTATS_VIDES: ResultatsRecherche = {
  etudiants: [],
  deliberations: [],
  comptes: [],
  reclamations: [],
};

/** En deçà, rien n'est demandé à l'API (comme elle). */
export const LONGUEUR_MIN = 2;
/** Au-delà, l'API refuse (400). */
export const LONGUEUR_MAX = 100;
