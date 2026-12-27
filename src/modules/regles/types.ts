/**
 * Règles et paramètres (M4 : CU02, CU13). Formes **proposées** à l'équipe backend (SPEC.md § 4) :
 * l'API ne livre pas encore ces routes. Les énumérations sont celles du SPEC.md du module `regles`
 * de delibera-core-api (§ 5). L'école n'est jamais envoyée : l'API la déduit du jeton (BNF12).
 * Montants décimaux en nombres JSON ; dates ISO « aaaa-mm-jj ».
 */

/** Objet du référentiel cité par une règle ou un jeu (Reference de M3). */
export type Reference = { id: number; code: string; libelle: string };

/** Liste paginée de Spring Data : seul `content` est lu. */
export type PageApi<T> = { content: T[] };

// --- Version d'une règle ou d'un jeu [Proposition : statut à trois valeurs] ---

/**
 * Cycle de vie d'une version : un brouillon s'édite ; l'activer archive la version active de même
 * portée, qui reste rattachée aux délibérations passées (T09).
 */
export const STATUTS_VERSION = ["BROUILLON", "ACTIVE", "ARCHIVEE"] as const;
export type StatutVersion = (typeof STATUTS_VERSION)[number];

// --- Règles de passage (CU02) ---

export const VARIABLES_REGLE = [
  "CREDITS_ANNUELS",
  "CREDITS_CUMULES",
  "DETTE_NIVEAU",
  "UE_VALIDEE",
  "MOYENNE_ANNUELLE",
] as const;
export type VariableRegle = (typeof VARIABLES_REGLE)[number];

export const OPERATEURS_COMPARAISON = [
  "SUP_EGAL",
  "SUP",
  "INF_EGAL",
  "INF",
  "EGAL",
  "DIFFERENT",
] as const;
export type OperateurComparaison = (typeof OPERATEURS_COMPARAISON)[number];

export const OPERATEURS_LOGIQUES = ["ET", "OU"] as const;
export type OperateurLogique = (typeof OPERATEURS_LOGIQUES)[number];

/** Condition d'une règle (ConditionRegle). */
export type ConditionVue = {
  id: number;
  ordre: number;
  variable: VariableRegle;
  operateur: OperateurComparaison;
  /** Pour UE_VALIDEE : 1 (validée) ou 0 (non validée) [Proposition]. */
  valeur: number;
  derogeable: boolean;
  /** Seulement pour une condition dérogeable ; fourni par le président du jury. */
  seuilLimite: number | null;
  /** Niveau visé, pour DETTE_NIVEAU seulement. */
  niveau: Reference | null;
  /** UE exigée, pour UE_VALIDEE seulement. */
  ue: Reference | null;
};

/** Version d'une règle de passage (GET /regles-passage, toutes versions comprises). */
export type ReglePassageVue = {
  id: number;
  /** Le couple (code, version) est unique dans l'école. */
  code: string;
  libelle: string;
  version: number;
  statut: StatutVersion;
  /** Un brouillon seulement : les autres versions ne changent plus (nouvelle version). */
  modifiable: boolean;
  dateEffet: string;
  /** Date-heure ISO de l'activation ; null pour un brouillon. */
  dateActivation: string | null;
  combinaison: OperateurLogique;
  /** Niveau de départ. */
  niveau: Reference;
  /** Niveau suivant du référentiel ; null en fin de parcours. Jamais saisi. */
  niveauArrivee: Reference | null;
  filiere: Reference | null;
  specialite: Reference | null;
  conditions: ConditionVue[];
  /** Délibérations qui ont figé cette version (M7). */
  deliberations: number;
};

export type ConditionRequete = {
  ordre: number;
  variable: VariableRegle;
  operateur: OperateurComparaison;
  valeur: number;
  derogeable: boolean;
  seuilLimite: number | null;
  niveauId: number | null;
  ueId: number | null;
};

/** Corps de POST /regles-passage (brouillon, version 1) et de PUT /regles-passage/{id}. */
export type EnregistrerRegleRequete = {
  code: string;
  libelle: string;
  niveauId: number;
  filiereId: number | null;
  specialiteId: number | null;
  dateEffet: string;
  combinaison: OperateurLogique;
  conditions: ConditionRequete[];
};

/** Corps de POST /regles-passage/{id}/nouvelle-version : code et portée ne changent pas. */
export type NouvelleVersionRegleRequete = Omit<
  EnregistrerRegleRequete,
  "code" | "niveauId" | "filiereId" | "specialiteId"
>;

// --- Paramètres de délibération (CU13) ---

export const PORTEES_PARAMETRES = ["ECOLE", "CYCLE", "NIVEAU"] as const;
export type PorteeParametres = (typeof PORTEES_PARAMETRES)[number];

export const MODES_RATTRAPAGE = ["REMPLACE_SN", "MEILLEURE_NOTE"] as const;
export type ModeRattrapage = (typeof MODES_RATTRAPAGE)[number];

export const MODES_MOYENNE = ["PONDEREE_PAR_CREDITS", "ARITHMETIQUE"] as const;
export type ModeMoyenne = (typeof MODES_MOYENNE)[number];

export const COMBINAISONS_CC = ["MOYENNE", "MEILLEURE_NOTE"] as const;
export type CombinaisonCC = (typeof COMBINAISONS_CC)[number];

export const TRAITEMENTS_ABSENCE = ["ZERO", "NON_EVALUE"] as const;
export type TraitementAbsence = (typeof TRAITEMENTS_ABSENCE)[number];

/** Réglages d'un jeu (ParametreDeliberation), sans sa portée. */
export type ReglagesParametres = {
  creditsAnnee: number;
  noteValidation: number;
  noteEliminatoire: number;
  capitalisationEC: boolean;
  modeRattrapage: ModeRattrapage;
  modeMoyenne: ModeMoyenne;
  combinaisonCC: CombinaisonCC;
  traitementAbsence: TraitementAbsence;
  delaiReclamationJours: number;
  historiqueAnnees: number;
  /** Crédits réputés acquis ajoutés au cumul (décision API 0040). */
  presumerCreditsAnterieurs: boolean;
  /** Au premier niveau de sa filière, niveaux précédents réputés acquis (décision API 0042). */
  presumerTroncCommun: boolean;
};

/** Version d'un jeu de paramètres (GET /parametres-deliberation, toutes versions comprises). */
export type JeuParametresVue = ReglagesParametres & {
  id: number;
  version: number;
  statut: StatutVersion;
  /**
   * Brouillon, ou jeu actif qu'aucune délibération clôturée n'a figé : il se modifie sur place.
   * Sinon, l'enregistrer crée une nouvelle version (CU13).
   */
  modifiable: boolean;
  dateActivation: string | null;
  annee: Reference;
  portee: PorteeParametres;
  /** Pour la portée CYCLE. */
  cycle: Reference | null;
  /** Pour la portée NIVEAU. */
  niveau: Reference | null;
  /**
   * Niveaux auxquels ce jeu s'applique aujourd'hui (algorithme A2, calculé par l'API) : vide pour
   * un brouillon, une version archivée ou un jeu masqué par un jeu plus précis.
   */
  niveauxAppliques: Reference[];
  /** Délibérations qui ont figé cette version (M7). */
  deliberations: number;
};

/** Corps de POST /parametres-deliberation (brouillon) et de PUT /parametres-deliberation/{id}. */
export type EnregistrerParametresRequete = ReglagesParametres & {
  anneeId: number;
  portee: PorteeParametres;
  cycleId: number | null;
  niveauId: number | null;
};

/** Corps de POST /parametres-deliberation/{id}/nouvelle-version : la portée ne change pas. */
export type NouvelleVersionParametresRequete = ReglagesParametres;

// --- Server Functions ---

/**
 * Ce que fait un enregistrement : créer (POST), modifier sur place un brouillon ou un jeu
 * modifiable (PUT), ou créer une nouvelle version à partir d'une version figée.
 */
export type CibleEnregistrement =
  | { type: "creation" }
  | { type: "modification"; id: number }
  | { type: "nouvelle-version"; id: number };

/**
 * Réponse d'une Server Function du module. `id` : version enregistrée, présente aussi en cas
 * d'échec de l'activation, quand le brouillon a bien été enregistré.
 */
export type ResultatRegles =
  | { ok: true; id: number }
  | { ok: false; message: string; erreurs?: Record<string, string>; id?: number };
