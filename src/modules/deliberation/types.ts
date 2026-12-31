import type { ConditionVue, VariableRegle } from "@/modules/regles/types";
import type { EtatDecision } from "@/components/ui/badge";
import type { QualiteJury } from "@/lib/permissions";

/**
 * Contrat de M7 tel que codé dans l'API (`DeliberationController`, `ClotureController`,
 * `DossierController`, `ReclamationController`). Dates sans fuseau : instants UTC
 * (`LocalDateTime`), à lire avec un « Z » ; `LocalDate` : jour calendaire.
 */

export type { EtatDecision };

export const ETATS_DECISION = [
  "ADMIS",
  "ADMIS_APRES_RATTRAPAGE",
  "A_DELIBERER",
  "SOUS_CONDITION",
  "AJOURNE",
  "BLOQUE_POUR_DETTE",
] as const satisfies readonly EtatDecision[];

export const STATUTS_DELIBERATION = [
  "EN_PREPARATION",
  "PRE_DELIBEREE",
  "EN_SEANCE",
  "CLOTUREE",
  "ROUVERTE",
] as const;
export type StatutDeliberation = (typeof STATUTS_DELIBERATION)[number];

export type StatutAnnee = "EN_PREPARATION" | "OUVERTE" | "CLOTUREE" | "ARCHIVEE";

export type MembreJuryVue = {
  utilisateurId: number;
  nomComplet: string | null;
  qualite: QualiteJury;
  dateDesignation: string;
  /** Faux si le compte a été désactivé depuis la désignation (décision 0030 de l'API). */
  compteActif: boolean;
};

export type RegleFigee = {
  id: number;
  code: string;
  version: number;
  filiere: string | null;
  specialite: string | null;
  /** Conditions de la version figée (seuils), décision 0033 de l'API ; absentes avant elle. */
  conditions?: ConditionVue[];
};

/** Dernière réclamation qui a rouvert la délibération (décision 0033 de l'API). */
export type ReouvertureVue = {
  reclamationId: number;
  numero: string;
  inscriptionAnnuelleId: number;
  matricule: string;
  nom: string;
  prenom: string;
  /** Date et heure UTC, sans fuseau. */
  dateReouverture: string;
  motif: string | null;
};

export type DeliberationVue = {
  id: number;
  anneeId: number;
  anneeCode: string;
  anneeStatut: StatutAnnee;
  niveauId: number;
  niveauCode: string;
  cycleId: number;
  cycleLibelle: string;
  statut: StatutDeliberation;
  /**
   * Jeu de paramètres retenu au dernier lancement ; nul avant le premier. Figé seulement à
   * l'ouverture de la séance (décision API 0041).
   */
  parametres: { id: number; version: number } | null;
  /** Règles retenues au dernier lancement ; vide avant le premier (et dans la liste). */
  regles: RegleFigee[];
  /** Le président d'abord, puis les membres. */
  jury: MembreJuryVue[];
  datePreDeliberation: string | null;
  dateSeance: string | null;
  dateCloture: string | null;
  datePublication: string | null;
  /** Délai de réclamation figé, en jours ; nul avant le premier lancement (décision 0033). */
  delaiReclamationJours?: number | null;
  /** Dernier jour de dépôt (publication + délai) ; nul avant la publication (décision 0033). */
  finDelaiReclamation?: string | null;
  /** Dernière réouverture sur réclamation ; détail seulement (décision 0033). */
  reouverture?: ReouvertureVue | null;
  verrou: number;
};

export type SituationVue = {
  id: number;
  propositionId: number;
  inscriptionAnnuelleId: number;
  matricule: string;
  nom: string;
  prenom: string;
  filiere: string | null;
  version: number;
  creditsAnnuels: number;
  creditsCumules: number;
  /** Part des crédits cumulés réputée acquise (décision API 0040) ; 0 sans présomption. */
  creditsReputes: number;
  detteTotale: number;
  moyenne: number | null;
  /** Des notes manquent. */
  incomplete: boolean;
  etatPropose: EtatDecision;
  explication: string | null;
  /** Code de la règle appliquée. */
  regle: string;
  regleVersion: number;
  /** Décision du jury sur cette version ; nulle s'il n'a pas statué. */
  etatDecide: EtatDecision | null;
  /** La décision du jury, sinon la proposition (décision 0019 de l'API). */
  etatRetenu: EtatDecision;
  verrou: number;
};

export type EtudiantSignale = {
  inscriptionAnnuelleId: number;
  matricule: string;
  nom: string;
  prenom: string;
};

export type RapportPreDeliberation = {
  situations: number;
  parEtat: Partial<Record<EtatDecision, number>>;
  incompletes: number;
  /** Étudiants qu'aucune règle figée ne couvre : bloqués, sans situation. */
  sansRegle: EtudiantSignale[];
  /** Paramètres et règles figés par ce lancement (le premier). */
  /** Ce lancement retient de nouvelles versions (premier lancement, ou versions changées). */
  figee: boolean;
  reprisesRattachees: number;
  reprisesSansDette: (EtudiantSignale & { ec: string })[];
};

/** Résultat d'une Server Function de M7. */
export type ResultatAction<T = undefined> =
  { ok: true; valeur: T } | { ok: false; message: string; code?: string };

export type ECVue = {
  resultatEcId: number;
  code: string;
  libelle: string;
  credits: number;
  noteEC: number | null;
  noteRelevee: number | null;
  noteRetenue: number | null;
  valide: boolean;
  eliminatoire: boolean;
  incomplet: boolean;
  creditsAcquis: number;
};

export type UEVue = {
  maquetteUeId: number;
  code: string;
  libelle: string;
  credits: number;
  moyenne: number | null;
  complete: boolean;
  valide: boolean;
  creditsAcquis: number;
  ecs: ECVue[];
};

export type DetteVue = { ec: string; credits: number; niveauOrigine: string; anneeOrigine: string };

/** Option de relèvement (A6), classée. */
export type OptionVue = {
  resultatEcId: number;
  ec: string;
  noteActuelle: number;
  noteCible: number;
  pointsAjoutes: number;
  creditsObtenus: number;
  rang: number;
};

/** UE prioritaire pour le rattrapage (A7), classée. */
export type UEPrioritaireVue = {
  maquetteUeId: number;
  ue: string;
  creditsApportes: number;
  ecart: number;
  rang: number;
};

export type DecisionVue = {
  id: number;
  etat: EtatDecision;
  motif: string;
  auteurId: number;
  auteur: string | null;
  dateDecision: string;
  uesExigees: string[];
  /** La décision change la proposition. */
  change: boolean;
};

export type RelevementVue = {
  ec: string;
  ancienneValeur: number;
  nouvelleValeur: number;
  motif: string;
  auteur: string | null;
  dateRelevement: string;
};

export type VersionVue = {
  situationId: number;
  numero: number;
  enVigueur: boolean;
  dateCalcul: string;
  etatPropose: EtatDecision;
  creditsAnnuels: number;
};

/** Dossier d'un étudiant : une version de sa situation (`GET /situations/{id}`). */
export type DossierVue = {
  deliberationId: number;
  situation: SituationVue;
  enVigueur: boolean;
  dateCalcul: string;
  ues: UEVue[];
  dettes: DetteVue[];
  options: OptionVue[];
  uesPrioritaires: UEPrioritaireVue[];
  decision: DecisionVue | null;
  /** Du plus ancien au plus récent. */
  relevements: RelevementVue[];
  versions: VersionVue[];
};

export type DonneesDecision = {
  etat: EtatDecision;
  motif: string;
  /** UE exigées (maquettes), pour SOUS_CONDITION seulement. */
  maquetteUeIds: number[];
  verrou: number;
};

/** Erreur d'action avec, le cas échéant, le champ concerné. */
export type ResultatDossier<T> =
  | { ok: true; valeur: T }
  | { ok: false; message: string; code?: string; champ?: "motif" | "ues" | "note" };

/** Étudiant signalé par la synthèse (dossier en attente, inscrit sans situation). */
export type EtudiantSignaleSynthese = {
  inscriptionAnnuelleId: number;
  situationId: number | null;
  matricule: string;
  nom: string;
  prenom: string;
};

/** GET /deliberations/{id}/synthese (CU08). */
export type SyntheseDeliberation = {
  deliberationId: number;
  statut: StatutDeliberation;
  inscrits: number;
  situations: number;
  /** Effectif par résultat retenu (décision du jury, sinon proposition). */
  parResultat: Partial<Record<EtatDecision, number>>;
  decisionsJury: number;
  relevements: number;
  /** Dossiers à délibérer sans décision : bloquent la validation. */
  enAttente: EtudiantSignaleSynthese[];
  /** Inscrits sans situation : bloquent la validation. */
  sansSituation: EtudiantSignaleSynthese[];
  validable: boolean;
  /** Délibération clôturée N-1 du même niveau (décision 0047) ; absente sans elle. */
  anneePrecedente?: AnneePrecedente | null;
};

/** Répartition de la délibération clôturée N-1 du même niveau (décision 0047 de l'API). */
export type AnneePrecedente = {
  deliberationId: number;
  anneeCode: string;
  situations: number;
  parResultat: Partial<Record<EtatDecision, number>>;
};

/** Condition d'une règle figée, à ses seuils réels (GET /deliberations/{id}/simulation). */
export type ConditionSimulable = {
  id: number;
  variable: VariableRegle;
  /** UE ou niveau visé. */
  cible: string | null;
  /** Symbole : ">=", "<"… */
  operateur: string;
  valeur: number;
  seuilLimite: number | null;
  derogeable: boolean;
};

export type SeuilSimule = { conditionId: number; valeur: number; seuilLimite: number | null };

/** GET et POST /deliberations/{id}/simulation (décision 0047). */
export type SimulationDeliberation = {
  deliberationId: number;
  regles: {
    code: string;
    version: number;
    combinaison: string;
    conditions: ConditionSimulable[];
  }[];
  avant: Partial<Record<EtatDecision, number>>;
  apres: Partial<Record<EtatDecision, number>>;
  /** Étudiants dont la proposition change, par nom. */
  changements: {
    situationId: number;
    inscriptionAnnuelleId: number;
    matricule: string;
    nom: string;
    prenom: string;
    avant: EtatDecision;
    apres: EtatDecision;
    decisionJury: EtatDecision | null;
  }[];
};

/** Étape contrôlée par « Prêt à clôturer ? » (décision 0046 de l'API). */
export type EtapeControlee = "OUVERTURE_SEANCE" | "CLOTURE" | "PUBLICATION";

/** Codes des contrôles ; celui d'un contrôle bloquant est aussi le code du refus de l'étape. */
export const CODES_CONTROLE = [
  "PRE_DELIBERATION_ABSENTE",
  "JURY_NON_CONSTITUE",
  "NOTES_SIGNALEES",
  "DOSSIERS_EN_ATTENTE",
  "INSCRITS_SANS_SITUATION",
  "JURY_INACTIF",
  "DECISIONS_ECARTEES",
  "RELEVEMENTS_NOMBREUX",
  "PV_NON_SIGNE",
] as const;
export type CodeControle = (typeof CODES_CONTROLE)[number];

export type Controle = {
  code: CodeControle;
  gravite: "BLOQUANT" | "AVERTISSEMENT";
  satisfait: boolean;
  /** Éléments en cause (0 si satisfait). */
  nombre: number;
  /** Explication en français de l'API ; le client traduit par le code. */
  message: string;
};

/** GET /deliberations/{id}/controles (décision 0046). */
export type ControlesDeliberation = {
  deliberationId: number;
  statut: StatutDeliberation;
  /** Absente une fois les résultats publiés. */
  etape: EtapeControlee | null;
  /** Aucun contrôle bloquant non satisfait. */
  pret: boolean;
  /** Bloquants d'abord. */
  controles: Controle[];
};

/** POST /deliberations/{id}/validation. */
export type RapportCloture = {
  deliberationId: number;
  dateCloture: string;
  synthese: SyntheseDeliberation;
  acquisEnregistres: number;
  acquisExistants: number;
  acquisRetires: number;
};

/** POST /deliberations/{id}/publication : données du PV (seule la date de publication sert ici). */
export type DonneesPublication = {
  deliberationId: number;
  datePublication: string | null;
};

/** GET /deliberations/{id}/comptes-designables : comptes actifs de l'école (décision 0030). */
export type CompteDesignable = {
  id: number;
  nomComplet: string;
  email: string;
};

export const STATUTS_RECLAMATION = [
  "RECUE",
  "EN_INSTRUCTION",
  "ACCEPTEE",
  "REJETEE",
  "HORS_DELAI",
] as const;
export type StatutReclamation = (typeof STATUTS_RECLAMATION)[number];

/** Réclamation (CU14), avec la demande de réouverture et son autorisation. */
export type ReclamationVue = {
  id: number;
  numero: string;
  deliberationId: number;
  inscriptionAnnuelleId: number;
  matricule: string;
  nom: string;
  prenom: string;
  /** Résultat d'EC contesté ; nul si la réclamation porte sur la décision. */
  resultatEcId: number | null;
  ec: string | null;
  objet: string;
  motif: string;
  /** Date sans heure. */
  dateDepot: string;
  statut: StatutReclamation;
  issue: string | null;
  dateCloture: string | null;
  enregistreePar: string | null;
  motifDemande: string | null;
  dateDemande: string | null;
  demandeePar: string | null;
  motifReouverture: string | null;
  dateReouverture: string | null;
  autoriseePar: string | null;
  verrou: number;
};

/** EC qu'une réclamation peut contester : ceux de la situation en vigueur. */
export type ECContestable = { resultatEcId: number; code: string; libelle: string };

/** Statut d'une note (M5). */
export type StatutNote = "PRESENT" | "ABSENT" | "ABSENT_JUSTIFIE" | "FRAUDE" | "DISPENSE";

/** État d'une ligne de l'écran « Résultats de rattrapage » (décision 0032 de l'API). */
export type EtatLigneRattrapage = "A_SAISIR" | "SAISIE" | "ABSENTE" | "SIGNALEE" | "CONFIRMEE";

/** Note de rattrapage attendue ou saisie d'un étudiant pour un EC. */
export type LigneRattrapage = {
  inscriptionPedagogiqueId: number;
  inscriptionAnnuelleId: number;
  matricule: string;
  nom: string;
  prenom: string;
  codeUE: string;
  codeEC: string;
  libelleEC: string;
  /** Nulle si la note de session normale est incomplète. */
  noteSessionNormale: number | null;
  /** EC validé ou compensé en session normale. */
  acquisSessionNormale: boolean;
  noteId: number | null;
  noteRattrapage: number | null;
  statut: StatutNote | null;
  /** Date et heure UTC, sans fuseau. */
  dateSaisie: string | null;
  etat: EtatLigneRattrapage;
};

/** GET /deliberations/{id}/rattrapage. */
export type RattrapageVue = {
  deliberationId: number;
  statut: StatutDeliberation;
  /** RATTRAPAGE_SAISIR et séance pas encore ouverte. */
  modifiable: boolean;
  /** Pré-délibération lancée : les notes attendues sont connues. */
  calculDisponible: boolean;
  datePreDeliberation: string | null;
  /** Notes saisies après la dernière pré-délibération. */
  notesApresCalcul: number;
  lignes: LigneRattrapage[];
};

/** Note envoyée par « Enregistrer N notes ». */
export type SaisieRattrapage = {
  inscriptionPedagogiqueId: number;
  valeur: number | null;
  statut: StatutNote;
};
