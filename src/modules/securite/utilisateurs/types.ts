import type { QualiteJury } from "@/lib/permissions";

/**
 * Comptes de l'école (CU12). Formes reprises des records de l'API (UtilisateurDto de
 * delibera-core-api : UtilisateurResumeReponse, FicheUtilisateurReponse, AffectationReponse,
 * AffectationRequete, CreerUtilisateurRequete, ModifierUtilisateurRequete). Instants en UTC
 * (ISO 8601), dates en aaaa-mm-jj ; un champ facultatif vaut `null`. L'école n'est jamais envoyée
 * par le client : l'API la déduit du jeton.
 */

export type StatutCompte =
  | "ACTIF"
  | "EN_ATTENTE_ACTIVATION"
  | "VERROUILLE"
  | "DESACTIVE"
  /** Compte d'une autre école invité ici, qui n'a pas encore accepté (décision 0044). */
  | "INVITATION_ENVOYEE";

/** Statuts des quatre indicateurs en tête de page. */
export const INDICATEURS_COMPTE: readonly StatutCompte[] = [
  "ACTIF",
  "EN_ATTENTE_ACTIVATION",
  "VERROUILLE",
  "DESACTIVE",
];

/** Statuts du filtre : ceux des indicateurs, plus les invitations en attente. */
export const STATUTS_COMPTE: readonly StatutCompte[] = [
  ...INDICATEURS_COMPTE,
  "INVITATION_ENVOYEE",
];

export type TypePerimetre = "ECOLE" | "CYCLE" | "NIVEAU";

/** Un rôle attribué à un compte, sur un périmètre et pour une période (AffectationReponse). */
export type Affectation = {
  id: number;
  roleId: number;
  /** Code du rôle (ADMIN_ECOLE, GESTIONNAIRE…) : sert seulement à choisir la couleur du badge. */
  roleCode: string;
  roleLibelle: string;
  typePerimetre: TypePerimetre;
  /** Cycle ou niveau visé ; null pour toute l'école. */
  perimetreId: number | null;
  /** Nom de l'école, du cycle ou « niveau · cycle » ; null si le cycle ou le niveau n'existe plus. */
  perimetreLibelle: string | null;
  dateDebut: string;
  /** null : sans limite. */
  dateFin: string | null;
  /** L'affectation vaut aujourd'hui (fuseau de l'école). */
  valide: boolean;
};

/** Ligne du tableau (GET /utilisateurs, page de UtilisateurResumeReponse). */
export type CompteResume = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  statut: StatutCompte;
  /** Dernière connexion réussie ; null si la personne ne s'est jamais connectée. */
  derniereConnexion: string | null;
  /** Libellés des rôles valables aujourd'hui (sans périmètre : voir la fiche). */
  roles: string[];
  /**
   * Compte aussi rattaché à une autre école (décision 0044) : identité en lecture seule, retrait
   * de l'école possible.
   */
  partage?: boolean;
};

export type EtatDeliberation = "EN_PREPARATION" | "EN_COURS" | "CLOTUREE";

/** Désignation dans un jury. L'API renvoie toujours une liste vide tant que M7 n'existe pas. */
export type JuryCompte = {
  deliberationId: number;
  libelle: string;
  qualite: QualiteJury;
  etat: EtatDeliberation;
};

/** Fiche d'un compte (GET /utilisateurs/{id}, FicheUtilisateurReponse). */
export type CompteDetail = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  statut: StatutCompte;
  /** null pour une invitation en attente : l'école ne voit que le nom et l'adresse. */
  creeLe: string | null;
  derniereConnexion: string | null;
  /** Échecs consécutifs depuis la dernière connexion réussie. */
  nbEchecs: number;
  /** Fin du verrouillage ; null si le compte n'est pas verrouillé. */
  verrouilleJusqua: string | null;
  sessionsOuvertes: number;
  doubleAuthentificationExigee: boolean;
  /** Enregistrement de l'application d'authentification ; null sans application. */
  totpEnregistreLe: string | null;
  /** Affectations de rôles, échues comprises. */
  affectations: Affectation[];
  jurys: JuryCompte[];
  partage?: boolean;
};

/** Ce qu'il faut d'un compte pour agir dessus depuis la liste ou depuis la fiche. */
export type CompteCible = Pick<
  CompteResume,
  "id" | "prenom" | "nom" | "email" | "statut" | "partage"
>;

/** Rôle proposé dans le formulaire (GET /roles : le rôle de la plateforme n'y figure jamais). */
export type RoleAttribuable = { id: number; code: string; libelle: string };

/** Cycle ou niveau de l'école (référentiel M3). */
export type PerimetreAttribuable = { id: number; type: "CYCLE" | "NIVEAU"; libelle: string };

export type OptionsAffectation = {
  roles: RoleAttribuable[];
  perimetres: PerimetreAttribuable[];
  /** Nom de l'école, affiché pour le périmètre « École ». */
  ecole: string;
};

/** Corps de POST /utilisateurs/{id}/affectations, et élément de POST /utilisateurs (AffectationRequete). */
export type DonneesAffectation = {
  roleId: number;
  typePerimetre: TypePerimetre;
  /** null pour ECOLE. */
  perimetreId: number | null;
  dateDebut: string;
  /** null : sans limite. */
  dateFin: string | null;
};

/** Corps de POST /utilisateurs (CreerUtilisateurRequete) : le lien d'activation part toujours. */
export type DonneesCompte = {
  email: string;
  prenom: string;
  nom: string;
  affectations: DonneesAffectation[];
};

/** Corps de PATCH /utilisateurs/{id} (ModifierUtilisateurRequete) : un champ absent ne change pas. */
export type DonneesIdentite = { prenom: string; nom: string };

/** Réponse d'une Server Function de cet écran. */
export type ResultatAction =
  /** `invitation` : l'adresse était celle d'un compte d'une autre école, invité (décision 0044). */
  | { ok: true; invitation?: boolean }
  | { ok: false; message: string; erreurs?: Record<string, string> };
