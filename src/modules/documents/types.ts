import type { EtatDecision } from "@/modules/deliberation/types";

/** Version d'un procès-verbal (CU09, `ProcesVerbalVue` de l'API). */
export type ProcesVerbalVue = {
  id: number;
  deliberationId: number;
  numero: string;
  /** 1 au premier PV, puis + 1 à chaque génération. */
  version: number;
  /** Généré hors séance et avant la clôture : ne se signe pas. */
  projet: boolean;
  dateGeneration: string;
  generePar: string | null;
  taille: number;
  /** Empreinte SHA-256 du fichier PDF. */
  empreinteSha256: string;
  /** Empreinte SHA-256 des données du PV, imprimée en pied de page. */
  empreinteContenu: string;
  dateSignature: string | null;
  signePar: string | null;
};

/** Listes par décision de l'API (les admis après rattrapage sont dans ADMIS). */
export const LISTES = ["ADMIS", "SOUS_CONDITION", "AJOURNE", "BLOQUE_POUR_DETTE"] as const;
export type EtatListe = (typeof LISTES)[number];

/**
 * Effectifs d'un ensemble de situations (`Statistiques.Ligne` de l'API, CU10) : aucune donnée
 * nominative. Admis = ADMIS et ADMIS_APRES_RATTRAPAGE ; délibérés = résultat retenu autre que
 * « à délibérer ».
 */
export type LigneStatistiques = {
  /** Nulle pour la synthèse. */
  deliberationId: number | null;
  annee: string | null;
  niveau: string | null;
  /** Code de la filière ; nul hors de la vue par filière. */
  filiere: string | null;
  /** Délibération non clôturée. */
  provisoire: boolean;
  effectif: number;
  deliberes: number;
  admis: number;
  /** Admis / délibérés en pourcentage, à une décimale ; nul sans délibéré. */
  tauxAdmission: number | null;
  /** Effectif par résultat retenu ; un état absent vaut zéro. */
  repartition: Partial<Record<EtatDecision, number>>;
  /** Situations sur lesquelles le jury a statué. */
  decisionsJury: number;
};

/** Réponse de GET /statistiques. */
export type Statistiques = {
  /** Au moins une délibération n'est pas clôturée. */
  provisoire: boolean;
  synthese: LigneStatistiques;
  /** Une ligne par délibération (année et niveau). */
  parNiveau: LigneStatistiques[];
  /** Une ligne par délibération et filière. */
  parFiliere: LigneStatistiques[];
};

/** Filtres de GET /statistiques et de son export ; absents = tout ce qui est accessible. */
export type FiltresStatistiques = { anneeId?: number; niveauId?: number; filiereId?: number };
