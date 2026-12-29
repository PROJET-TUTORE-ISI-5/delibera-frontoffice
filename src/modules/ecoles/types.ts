/**
 * Écoles clientes (M2, CU15), console de l'administrateur de la plateforme. Formes reprises des
 * DTO de l'API (EcoleDto de delibera-core-api : EcoleReponse, CreerEcoleRequete,
 * SuspensionRequete). Dates en AAAA-MM-JJ.
 */

export type StatutEcole = "ACTIVE" | "SUSPENDUE";

/** Comptes d'une école par état : des nombres seulement (BNF13). */
export type ComptesEcole = {
  actifs: number;
  enAttenteActivation: number;
  desactives: number;
  total: number;
};

/** École cliente (GET /ecoles, réponse des actions). */
export type Ecole = {
  id: number;
  code: string;
  nom: string;
  sigle: string;
  statut: StatutEcole;
  /** Date d'adhésion, dans le fuseau de l'école. */
  dateAdhesion: string;
  /** Identifiant IANA (Africa/Douala). */
  fuseauHoraire: string;
  /** Code TOTP exigé à la connexion. */
  doubleAuthentification: boolean;
  /** Absent d'une API qui ne le fournit pas encore (branche feature/ecole-nombre-comptes). */
  comptes?: ComptesEcole;
  /** Un logo est déposé (décision 0034 de l'API) ; absent avant elle. */
  logo?: boolean;
};

/** Corps de POST /ecoles : l'école et son premier administrateur. */
export type DonneesNouvelleEcole = {
  code: string;
  nom: string;
  sigle: string;
  /** Absent : Africa/Douala (fuseau par défaut de l'API). */
  fuseauHoraire?: string;
  doubleAuthentification: boolean;
  administrateur: { email: string; prenom: string; nom: string };
};

/** Corps de PATCH /ecoles/{id} (console) : un champ absent ne change pas ; ni code ni sigle. */
export type ModifierEcoleRequete = {
  nom?: string;
  fuseauHoraire?: string;
  doubleAuthentification?: boolean;
};

/** État d'un compte dans l'école (StatutCompte de M1 ; invitation : décision 0044). */
export type StatutCompte =
  "EN_ATTENTE_ACTIVATION" | "INVITATION_ENVOYEE" | "ACTIF" | "VERROUILLE" | "DESACTIVE";

/** Administrateur de l'école, vu dans la fiche (VuesEcole.Administrateur, décision 0045). */
export type Administrateur = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  statut: StatutCompte;
  /** Instant UTC ; absent si le compte ne s'est jamais connecté. */
  derniereConnexion?: string | null;
  /** Application d'authentification enregistrée (double authentification). */
  applicationEnregistree: boolean;
  /** N'a pas encore rejoint l'école : il peut être remplacé et son lien renvoyé (0045). */
  enAttente: boolean;
};

/** POST et PUT /ecoles/{id}/administrateurs (AdministrateurRequete). */
export type AdministrateurRequete = { email: string; prenom: string; nom: string };

/** Utilisation d'une école (VuesEcole.Utilisation) : des volumes seulement (BNF13). */
export type Utilisation = {
  comptes: ComptesEcole;
  /** Connexions réussies des 30 derniers jours. */
  connexions30Jours: number;
  /** Vide tant que les délibérations (M7) ne sont pas livrées. */
  deliberationsParStatut: Record<string, number>;
  /** 0 tant que le stockage des documents (M8) n'est pas livré. */
  volumeDocumentsOctets: number;
  /** Modules dont les chiffres valent 0 en attendant leur livraison, en clair. */
  sourcesEnAttente: string[];
};

/** Action du journal d'audit sur l'école (ECOLE_*), dans VuesEcole.Historique. */
export type Historique = {
  action: string;
  /** Instant UTC. */
  date: string;
  auteurId?: number | null;
  resume?: string | null;
  motif?: string | null;
};

/** GET /ecoles/{id}/fiche (VuesEcole.FicheEcole). */
export type FicheEcole = {
  ecole: Ecole;
  /** Le plus ancien des administrateurs ; absent s'il n'y en a aucun. */
  administrateur?: Administrateur | null;
  /** Administrateurs de l'école, du plus ancien au plus récent (décision 0045). */
  administrateurs?: Administrateur[];
  utilisation: Utilisation;
  /** De la plus récente à la plus ancienne. */
  historique: Historique[];
};

/** Ligne du tableau de bord (VuesEcole.UtilisationEcole). */
export type UtilisationEcole = {
  id: number;
  code: string;
  nom: string;
  statut: StatutEcole;
  comptes: ComptesEcole;
  /** 0 tant que les délibérations (M7) ne sont pas livrées. */
  deliberationsEnCours: number;
  /** Connexions réussies, dans l'ordre de `mois`. */
  connexionsParMois: number[];
};

/** GET /plateforme/utilisation?mois=6 (VuesEcole.UtilisationPlateforme). */
export type UtilisationPlateforme = {
  ecolesParStatut: Partial<Record<StatutEcole, number>>;
  /** Mois couverts (AAAA-MM), du plus ancien au plus récent, mois en cours compris. */
  mois: string[];
  ecoles: UtilisationEcole[];
  sourcesEnAttente: string[];
};

/** GET /ecoles/courante (EcoleCouranteReponse) : l'école du jeton, jamais une autre (BNF12). */
export type EcoleCouranteReponse = {
  code: string;
  nom: string;
  sigle: string;
  fuseauHoraire: string;
  doubleAuthentification: boolean;
  /** Un logo est déposé : GET /ecoles/courante/logo (décision 0034 de l'API). */
  logo: boolean;
  /** Comptes non désactivés ; présent seulement avec PARAM_GERER. */
  nombreComptesActifs?: number | null;
};

/** Corps de PATCH /ecoles/courante (ParametrerEcoleRequete) : un champ absent ne change pas. */
export type ParametrerEcoleRequete = {
  nom?: string;
  sigle?: string;
  fuseauHoraire?: string;
  doubleAuthentification?: boolean;
};

/** Page de Spring Data : seul `content` est lu. */
export type PageApi<T> = { content: T[] };

/** Réponse d'une Server Function de la console ; `id` : école créée. */
export type ResultatEcole =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };
