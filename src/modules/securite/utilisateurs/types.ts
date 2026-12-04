import type { QualiteJury } from "@/lib/permissions";

/**
 * Comptes de l'école (CU12). Formes attendues de l'API : [Proposition] tant qu'elles ne sont pas
 * dans le Swagger (SPEC.md du module, section 4). L'école n'est jamais envoyée par le client :
 * l'API la déduit du jeton.
 */

export type StatutCompte = "ACTIF" | "EN_ATTENTE_ACTIVATION" | "VERROUILLE" | "DESACTIVE";

export const STATUTS_COMPTE: readonly StatutCompte[] = [
  "ACTIF",
  "EN_ATTENTE_ACTIVATION",
  "VERROUILLE",
  "DESACTIVE",
];

export type TypePerimetre = "ECOLE" | "CYCLE" | "NIVEAU";

/** Un rôle attribué à un compte, sur un périmètre et pour une période. */
export type Affectation = {
  id: number;
  roleId: number;
  /** Code du rôle (ADMIN_ECOLE, GESTIONNAIRE…) : sert seulement à choisir la couleur du badge. */
  roleCode: string;
  role: string;
  typePerimetre: TypePerimetre;
  /** Cycle ou niveau visé ; absent pour toute l'école. */
  perimetreId?: number;
  perimetre?: string;
  /** Dates ISO (aaaa-mm-jj). */
  debut: string;
  fin?: string;
};

/** Ligne du tableau (GET /utilisateurs). */
export type CompteResume = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  statut: StatutCompte;
  affectations: Affectation[];
  /** Date-heure ISO de la dernière connexion ; absente si la personne ne s'est jamais connectée. */
  derniereConnexion?: string;
  /** Fin du verrouillage (statut VERROUILLE). */
  verrouilleJusqua?: string;
};

export type EtatDeliberation = "EN_PREPARATION" | "EN_COURS" | "CLOTUREE";

/** Fiche d'un compte (GET /utilisateurs/{id}). */
export type CompteDetail = CompteResume & {
  creeLe: string;
  creePar?: string;
  /** Échecs de connexion depuis la dernière connexion réussie. */
  echecsDepuisConnexion: number;
  sessionsOuvertes: number;
  jurys: {
    deliberationId: number;
    libelle: string;
    qualite: QualiteJury;
    etat: EtatDeliberation;
  }[];
  doubleAuthentification: { exigee: boolean; enregistreeLe?: string };
};

/** Rôle proposé dans le formulaire (GET /roles). ECOLE_GERER n'y figure jamais. */
export type RoleAttribuable = { id: number; code: string; libelle: string };

/** Cycle ou niveau de l'école (référentiel M3). */
export type PerimetreAttribuable = { id: number; type: "CYCLE" | "NIVEAU"; libelle: string };

export type OptionsAffectation = {
  roles: RoleAttribuable[];
  perimetres: PerimetreAttribuable[];
  /** Nom de l'école, affiché pour le périmètre « École ». */
  ecole: string;
};

/** Corps de POST /utilisateurs et de PUT /utilisateurs/{id}. */
export type DonneesCompte = {
  prenom: string;
  nom: string;
  email: string;
  affectations: {
    roleId: number;
    typePerimetre: TypePerimetre;
    perimetreId?: number;
    debut: string;
    fin?: string;
  }[];
  /** Création seulement : envoyer le lien d'activation tout de suite. */
  envoyerLien?: boolean;
};

/** Réponse d'une Server Function de cet écran. */
export type ResultatAction =
  { ok: true } | { ok: false; message: string; erreurs?: Record<string, string> };
