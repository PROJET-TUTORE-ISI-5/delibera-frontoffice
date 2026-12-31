/**
 * Contrat de M5 (import), tel que l'expose delibera-core-api (Swagger, `ImportController`,
 * `VuesImport`). Le client n'interprète jamais les lignes : l'API lit le fichier, propose la
 * correspondance des colonnes, signale les anomalies et enregistre.
 */

export const TYPES_DONNEES = [
  "ETUDIANTS_INSCRIPTIONS",
  "MAQUETTE",
  "INSCRIPTIONS_PEDAGOGIQUES",
  "NOTES",
  "NOTES_RATTRAPAGE",
  "ACQUIS",
] as const;
export type TypeDonnees = (typeof TYPES_DONNEES)[number];

export type StatutImport = "EN_ATTENTE" | "VALIDE";

export type FormatModele = "XLSX" | "CSV";

/** Colonne du modèle d'un type de données (modèles provisoires, décision 0009 de l'API). */
export type ColonneVue = {
  nom: string;
  description: string;
  obligatoire: boolean;
  exemple: string;
};

/** Anomalie d'une ligne du fichier : la ligne n'est jamais importée. */
export type AnomalieVue = {
  /** Numéro de la ligne dans le fichier (1 : ligne d'en-tête). */
  ligne: number;
  /** Colonne du modèle concernée, ou null. */
  colonne: string | null;
  code: string;
  message: string;
};

export type LigneApercu = { numero: number; valeurs: string[] };

/** Réponse de POST /imports : rien n'est encore enregistré. */
export type ApercuImport = {
  id: number;
  type: TypeDonnees;
  nomFichier: string;
  anneeId: number;
  colonnesFichier: string[];
  colonnesModele: ColonneVue[];
  /** Colonne du modèle → en-tête du fichier. */
  correspondance: Record<string, string>;
  colonnesManquantes: string[];
  /** 20 premières lignes au plus. */
  premieresLignes: LigneApercu[];
  nbLignes: number;
  anomalies: AnomalieVue[];
  dejaImporte: boolean;
  /** Fin de conservation de l'aperçu (UTC, 24 heures). */
  expireLe: string;
  /** Cellules corrigées dans l'aperçu (décision 0049 de l'API). */
  nbCorrections: number;
};

/** Ligne de l'aperçu, corrections appliquées (GET /imports/{id}/lignes, décision 0049). */
export type LigneCorrigee = {
  numero: number;
  valeurs: string[];
  /** Valeur du fichier des cellules corrigées, par position de colonne. */
  valeursFichier: Record<string, string>;
  anomalies: AnomalieVue[];
};

export type PageLignes = {
  content: LigneCorrigee[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** Cellule à corriger : ligne du fichier, position de la colonne (à partir de 0), valeur. */
export type CorrectionSaisie = { ligne: number; colonne: number; valeur: string };

/** Corps de POST /imports/{id}/validation. */
export type DonneesValidation = {
  /** Vide : correspondance proposée par l'aperçu. */
  correspondance: Record<string, string>;
  lignesExclues: number[];
};

/** Réponse de POST /imports/{id}/validation. */
export type RapportImport = {
  id: number;
  lignesLues: number;
  importees: number;
  exclues: number;
  enAnomalie: number;
  anomalies: AnomalieVue[];
};

/** Élément de GET /imports et GET /imports/{id} (sans le contenu du fichier). */
export type ImportVue = {
  id: number;
  type: TypeDonnees;
  nomFichier: string;
  anneeId: number;
  statut: StatutImport;
  dateImport: string;
  dateValidation: string | null;
  expireLe: string | null;
  nbLignes: number;
  nbImportees: number;
  nbExclues: number;
  nbAnomalies: number;
  /** Cellules corrigées dans l'aperçu avant la validation (décision 0049 de l'API). */
  nbCorrections: number;
};

/** Page de Spring Data (GET /imports) : compteurs à la racine, `number` commence à 0. */
export type PageImports = {
  content: ImportVue[];
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
};
