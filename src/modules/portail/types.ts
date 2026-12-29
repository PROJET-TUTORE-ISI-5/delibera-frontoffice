/**
 * Accès des étudiants au portail (décision 0048 de l'API) : vues du gestionnaire.
 */

export type StatutAcces = "SANS_ACCES" | "CODE_EN_ATTENTE" | "CODE_EXPIRE" | "ACTIF";

/** GET /acces-etudiants?anneeId&niveauId : un inscrit du niveau. Instants en UTC (ISO). */
export type AccesEtudiant = {
  etudiantId: number;
  matricule: string;
  nom: string;
  prenom: string;
  statut: StatutAcces;
  codeExpireLe: string | null;
  derniereConnexion: string | null;
};

/** POST /etudiants/{id}/code-acces : le code en clair n'est donné qu'une fois. */
export type CodeAccesEmis = {
  etudiantId: number;
  matricule: string;
  nom: string;
  prenom: string;
  codeEcole: string | null;
  code: string;
  expireLe: string;
};

export type ResultatAction<T> = { ok: true; valeur: T } | { ok: false; message: string };

/** Feuille PDF des codes, encodée pour traverser la Server Action. */
export type FeuilleCodes = { nom: string; base64: string };
