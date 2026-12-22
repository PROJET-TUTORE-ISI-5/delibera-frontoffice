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

/** Onglet de l'écran Statistiques (`?vue=` dans l'adresse ; absent = vue d'ensemble). */
export type VueStatistiques = "ensemble" | "rattrapage" | "jury";

/**
 * GET /statistiques/rattrapage (décision 0031 de l'API) : aucune donnée nominative. Un étudiant
 * est « au rattrapage » si une UE de sa situation a une note de rattrapage retenue. Les taux sont
 * en pourcentage à une décimale, nuls sans effectif.
 */
export type StatistiquesRattrapage = {
  provisoire: boolean;
  deliberes: number;
  etudiantsAuRattrapage: number;
  /** UE présentées au rattrapage (une par étudiant et par UE). */
  uesPresentees: number;
  /** UE présentées au rattrapage et validées après lui. */
  uesValidees: number;
  admisGraceAuRattrapage: number;
  /** Crédits annuels gagnés en moyenne par étudiant au rattrapage ; nul sans étudiant. */
  creditsGagnesMoyenne: number | null;
  /** Résultat retenu des étudiants au rattrapage. */
  issue: Partial<Record<EtatDecision, number>>;
  parNiveau: {
    deliberationId: number;
    annee: string;
    niveau: string;
    provisoire: boolean;
    etudiantsAuRattrapage: number;
    creditsAvant: number | null;
    creditsApres: number | null;
    /** Seuil des crédits annuels s'il est le même pour toutes les règles ; nul sinon. */
    seuil: number | null;
  }[];
  /** Du plus faible taux de validation en session normale au plus fort. */
  ues: {
    code: string;
    libelle: string;
    niveau: string;
    credits: number;
    inscrits: number;
    presentesAuRattrapage: number;
    tauxSessionNormale: number | null;
    tauxFinal: number | null;
  }[];
  /** Situations calculées avant la décision 0031 : sans avant/après. */
  situationsNonRenseignees: number;
};

export type SeuilStatistiques = { seuil: number | null; seuilLimite: number | null };

/**
 * GET /statistiques/jury (décision 0031 de l'API) : aucune donnée nominative. Une proposition
 * définitive (autre que « à délibérer ») est modifiée si le jury a retenu un autre résultat.
 */
export type StatistiquesJury = {
  provisoire: boolean;
  deliberes: number;
  casADeliberer: number;
  propositionsDefinitives: number;
  propositionsConfirmees: number;
  propositionsModifiees: number;
  /** Propositions modifiées d'étudiants dont une note d'EC a été relevée. */
  modifieesAvecRelevement: number;
  relevements: number;
  etudiantsReleves: number;
  /** Résultat retenu des cas à délibérer, par délibération. */
  casParNiveau: {
    deliberationId: number;
    annee: string;
    niveau: string;
    provisoire: boolean;
    repartition: Partial<Record<EtatDecision, number>>;
  }[];
  deliberations: {
    deliberationId: number;
    annee: string;
    niveau: string;
    provisoire: boolean;
    president: string | null;
    seuils: SeuilStatistiques[];
    casExamines: number;
    admisParLeJury: number;
    dateCloture: string | null;
  }[];
};
