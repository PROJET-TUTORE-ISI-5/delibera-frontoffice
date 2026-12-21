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
};

export type RegleFigee = {
  id: number;
  code: string;
  version: number;
  filiere: string | null;
  specialite: string | null;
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
  /** Jeu de paramètres figé ; nul avant le premier lancement. */
  parametres: { id: number; version: number } | null;
  /** Règles figées ; vide avant le premier lancement (et dans la liste). */
  regles: RegleFigee[];
  /** Le président d'abord, puis les membres. */
  jury: MembreJuryVue[];
  datePreDeliberation: string | null;
  dateSeance: string | null;
  dateCloture: string | null;
  datePublication: string | null;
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
  figee: boolean;
  reprisesRattachees: number;
  reprisesSansDette: (EtudiantSignale & { ec: string })[];
};

/** Résultat d'une Server Function de M7. */
export type ResultatAction<T = undefined> =
  { ok: true; valeur: T } | { ok: false; message: string; code?: string };
