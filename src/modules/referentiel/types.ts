/**
 * Référentiel académique (M3, CU01), lot A : cycles et niveaux. Formes reprises des records de
 * l'API (CycleResponse, NiveauResponse, EnregistrerCycleRequest, EnregistrerNiveauRequest de
 * delibera-core-api). L'école n'est jamais envoyée par le client : l'API la déduit du jeton.
 */

/** Cycle de l'école (GET /cycles). */
export type Cycle = { id: number; code: string; libelle: string };

/** Niveau de l'école, avec son cycle et son niveau suivant (GET /niveaux). */
export type Niveau = {
  id: number;
  code: string;
  /** Numéro du niveau dans son cycle. */
  numero: number;
  libelle: string;
  /** Le niveau délivre un diplôme ; indépendant du niveau suivant (L3 est diplômant et mène à M1). */
  diplomant: boolean;
  cycleId: number;
  cycleCode: string;
  cycleLibelle: string;
  /** Absent (null) pour une sortie de parcours. Peut appartenir à un autre cycle. */
  niveauSuivantId: number | null;
  niveauSuivantCode: string | null;
};

/** Corps de POST /cycles et de PUT /cycles/{id}. */
export type DonneesCycle = { code: string; libelle: string };

/** Corps de POST /niveaux et de PUT /niveaux/{id}. */
export type DonneesNiveau = {
  code: string;
  numero: number;
  libelle: string;
  diplomant: boolean;
  cycleId: number;
  niveauSuivantId: number | null;
};

/**
 * Liste paginée de Spring Data (GET /cycles, GET /niveaux). Seul `content` est lu : il existe dans
 * les deux formes de sérialisation de Spring Data (directe et « via DTO »).
 */
export type PageApi<T> = { content: T[] };

/*
 * Lot B (contrat livré le 08/12/2026, SPEC.md § 4.2) : noms des records de l'API (VuesReferentiel,
 * RequetesReferentiel). Dates ISO « aaaa-mm-jj ».
 */

/** Objet du référentiel cité par un autre (Reference). */
export type Reference = { id: number; code: string; libelle: string };

// --- Années, semestres, sessions ---

export const STATUTS_ANNEE = ["EN_PREPARATION", "OUVERTE", "CLOTUREE", "ARCHIVEE"] as const;
export type StatutAnnee = (typeof STATUTS_ANNEE)[number];

/** Année académique (GET /annees-academiques). Code et dates ne changent plus après création. */
export type AnneeVue = {
  id: number;
  code: string;
  dateDebut: string;
  dateFin: string;
  statut: StatutAnnee;
};

/** Corps de POST /annees-academiques. */
export type CreerAnneeRequete = { code: string; dateDebut: string; dateFin: string };

/** Dernier segment des routes de transition (POST /annees-academiques/{id}/<transition>). */
export const TRANSITIONS_ANNEE = ["ouverture", "cloture", "archivage"] as const;
export type TransitionAnnee = (typeof TRANSITIONS_ANNEE)[number];

/** Semestre d'une année (GET /annees-academiques/{id}/semestres). */
export type SemestreVue = { id: number; anneeId: number; libelle: string; rang: number };

/** Corps de POST /annees-academiques/{id}/semestres. */
export type SemestreRequete = { libelle: string; rang: number };

export const TYPES_SESSION = ["NORMALE", "RATTRAPAGE"] as const;
export type TypeSession = (typeof TYPES_SESSION)[number];

/** Session d'évaluation d'une année (GET /annees-academiques/{id}/sessions-evaluation). */
export type SessionVue = {
  id: number;
  anneeId: number;
  type: TypeSession;
  dateDebut: string;
  dateFin: string;
};

/** Corps de POST /annees-academiques/{id}/sessions-evaluation. */
export type SessionRequete = { type: TypeSession; dateDebut: string; dateFin: string };

// --- Filières, spécialités, classes ---

/** Filière, avec son cycle (non modifiable) et les niveaux couverts, par numéro (GET /filieres). */
export type FiliereVue = {
  id: number;
  code: string;
  libelle: string;
  cycle: Reference;
  niveaux: Reference[];
};

/** Corps de PUT /filieres/{id}, /specialites/{id}, et de POST et PUT /ues, /ecs. */
export type CodeLibelleRequete = { code: string; libelle: string };

/** Corps de POST /filieres : au moins un niveau, tous du cycle. */
export type CreerFiliereRequete = {
  code: string;
  libelle: string;
  cycleId: number;
  niveauIds: number[];
};

/** Corps de PUT /filieres/{id}/niveaux : remplace toute la liste. */
export type NiveauxRequete = { niveauIds: number[] };

/** Spécialité d'une filière (GET /specialites). La filière ne change pas après création. */
export type SpecialiteVue = { id: number; code: string; libelle: string; filiere: Reference };

/** Corps de POST /specialites. */
export type CreerSpecialiteRequete = { filiereId: number; code: string; libelle: string };

/** Classe d'une année (GET /classes). */
export type ClasseVue = {
  id: number;
  libelle: string;
  anneeId: number;
  anneeCode: string;
  niveau: Reference;
  filiere: Reference;
  specialite: Reference | null;
};

/** Corps de POST /classes et de PUT /classes/{id} (l'API ignore `anneeId` à la modification). */
export type DonneesClasse = {
  anneeId: number;
  libelle: string;
  niveauId: number;
  filiereId: number;
  specialiteId: number | null;
};

// --- Catalogue ---

/** UE ou EC du catalogue de l'école (GET /ues, GET /ecs). */
export type ElementCatalogueVue = { id: number; code: string; libelle: string };

/** Premier segment des routes du catalogue : /ues ou /ecs. */
export const CATALOGUES = ["ues", "ecs"] as const;
export type Catalogue = (typeof CATALOGUES)[number];

// --- Maquettes ---

export const NATURES_EVALUATION = ["CC", "TP", "SN", "RAT"] as const;
/** Nature d'un type d'évaluation, toujours prise dans l'énumération, jamais déduite du libellé. */
export type NatureEvaluation = (typeof NATURES_EVALUATION)[number];

/** Semestre d'une maquette, avec son année. */
export type SemestreReference = {
  id: number;
  libelle: string;
  rang: number;
  anneeId: number;
  anneeCode: string;
};

export type TypeEvaluationVue = {
  id: number;
  nature: NatureEvaluation;
  libelle: string;
  /** Poids dans la note de l'EC, décimal (deux décimales). */
  pourcentage: number;
};

export type EnseignementVue = {
  id: number;
  ec: Reference;
  credits: number;
  typesEvaluation: TypeEvaluationVue[];
};

/** UE programmée pour une année (GET /maquettes), complète. */
export type MaquetteVue = {
  id: number;
  ue: Reference;
  niveau: Reference;
  semestre: SemestreReference;
  obligatoire: boolean;
  /** Somme des crédits des enseignements, calculée par l'API : jamais recalculée par le client. */
  credits: number;
  filieres: Reference[];
  /** Spécialités auxquelles l'UE se limite ; vide : toutes celles de ses filières. */
  specialites: Reference[];
  enseignements: EnseignementVue[];
};

export type DonneesTypeEvaluation = {
  nature: NatureEvaluation;
  libelle: string;
  pourcentage: number;
};

export type DonneesEnseignement = {
  ecId: number;
  credits: number;
  typesEvaluation: DonneesTypeEvaluation[];
};

/** Corps de POST /maquettes et de PUT /maquettes/{id} : la maquette entière, sans les crédits. */
export type DonneesMaquette = {
  ueId: number;
  niveauId: number;
  semestreId: number;
  obligatoire: boolean;
  filiereIds: number[];
  specialiteIds: number[];
  enseignements: DonneesEnseignement[];
};

/** Réponse d'une Server Function de cet écran ; `id` : élément créé. */
export type ResultatReferentiel =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };
