import type { DesignationJury } from "@/lib/permissions";
import type { JetonsSession } from "@/lib/session/cookies";

/**
 * Contrat attendu des routes /api/v1/auth/** et /api/v1/moi de delibera-core-api (M1).
 * Ces routes sont encore des [Proposition] du SPEC.md de l'API : tout changement de leur côté se
 * reporte ici et dans modules/securite/SPEC.md, section « Contrat de l'API ».
 */

/** Réponse de POST /auth/connexion (record ResultatConnexion). */
export type ResultatConnexion = {
  /** Vrai si l'école exige un code TOTP : la session n'est ouverte qu'après POST /auth/code. */
  doubleAuthentificationRequise: boolean;
  /** Vrai à la première connexion : le mot de passe doit être changé avant toute autre action. */
  doitChangerMotDePasse: boolean;
  /** Présents si la session est ouverte. */
  jetons?: JetonsSession;
  /** Jeton court qui relie l'étape du code à la connexion (si doubleAuthentificationRequise). */
  jetonIntermediaire?: string;
};

/** Personne dont le mot de passe vient d'être vérifié (jamais avant : planche « règles de confidentialité »). */
export type Titulaire = {
  prenom: string;
  nom: string;
  email: string;
  /** École de rattachement : code court (SJI) et nom (Saint Jean Ingénieur). */
  ecole?: { code: string; nom: string };
};

/**
 * [Proposition] contrat attendu – POST /auth/code/contexte { jetonIntermediaire } :
 * identité affichée sur l'écran du code (le mot de passe a déjà été vérifié).
 */
export type ContexteCode = { titulaire: Titulaire };

/**
 * [Proposition] contrat attendu – POST /auth/activation/contexte { jeton } (lien de 72 h) :
 * de quoi accueillir la personne à sa première connexion.
 */
export type ContexteActivation = {
  titulaire: Titulaire;
  /** L'école exige la double authentification : le parcours compte alors trois étapes. */
  doubleAuthentificationExigee: boolean;
};

/** [Proposition] contrat attendu – POST /auth/reinitialisation/contexte { jeton } (lien de 30 min). */
export type ContexteReinitialisation = { email: string };

/**
 * [Proposition] contrat attendu – réponse de POST /auth/activation { jeton, motDePasse }.
 * Sans double authentification, la session est ouverte (jetons). Sinon, l'API renvoie de quoi
 * enrôler l'application d'authentification, puis POST /auth/totp/activation ouvre la session.
 */
export type ResultatActivation = {
  jetons?: JetonsSession;
  enrolement?: EnrolementTotp;
};

export type EnrolementTotp = {
  /** Relie l'étape « Vérification » à l'activation (gardé dans le cookie delibera_code). */
  jetonIntermediaire: string;
  /** Clé secrète en base 32, à saisir à la main si le QR code ne se scanne pas. */
  cleSecrete: string;
  /** QR code de l'URI otpauth://, déjà rendu par l'API (data:image/png;base64,… ou svg). */
  qrCode: string;
};

/** [Proposition] contrat attendu – POST /auth/google/autorisation { redirection }. */
export type AutorisationGoogle = {
  /** Adresse de la page de consentement Google (paramètre state compris). */
  url: string;
  /** Valeur du paramètre state, à comparer au retour (protection CSRF de l'échange OAuth). */
  etat: string;
};

/**
 * Codes d'erreur de l'API M1 dont dépend l'affichage (le client se fie au code, jamais au texte).
 * [Proposition] tant qu'ils ne figurent pas dans le Swagger.
 */
export const CODES_SECURITE = {
  /** Bon mot de passe, compte désactivé : écran dédié, sans motif. Extension : titulaire. */
  COMPTE_DESACTIVE: "COMPTE_DESACTIVE",
  /** Bon mot de passe, école suspendue : écran dédié. Extension : titulaire. */
  ECOLE_SUSPENDUE: "ECOLE_SUSPENDUE",
  /** 5e code faux, mot de passe déjà vérifié. Extensions : titulaire, deverrouillageA (ISO). */
  COMPTE_VERROUILLE: "COMPTE_VERROUILLE",
  /** Code TOTP faux ou expiré. Extension : tentativesRestantes. */
  CODE_INCORRECT: "CODE_INCORRECT",
  /** Lien d'activation ou de réinitialisation expiré ou déjà utilisé. */
  LIEN_EXPIRE: "LIEN_EXPIRE",
  /** Adresse Google rattachée à aucun compte. Extension : email (adresse Google). */
  COMPTE_GOOGLE_NON_RATTACHE: "COMPTE_GOOGLE_NON_RATTACHE",
} as const;

/** Écran dédié affiché après la vérification du mot de passe (ou du compte Google). */
export type EcranRefus =
  | { type: "desactive"; titulaire?: Titulaire }
  | { type: "suspendue"; titulaire?: Titulaire }
  | { type: "verrouille"; titulaire?: Titulaire; deverrouillageA?: string };

/** Issue d'une connexion avec Google signalée à la page de connexion (cookie très court). */
export type IssueGoogleAffichee =
  | { type: "non-rattache"; email: string }
  | { type: "desactive" | "suspendue"; titulaire?: Titulaire }
  | { type: "echec" };

/** Lit l'extension `titulaire` d'une erreur de l'API, si elle a la forme attendue. */
export function titulaireDe(extension: unknown): Titulaire | undefined {
  if (typeof extension !== "object" || extension === null) return undefined;
  const t = extension as Record<string, unknown>;
  if (typeof t.prenom !== "string" || typeof t.nom !== "string") return undefined;
  const ecole = t.ecole as Record<string, unknown> | undefined;
  return {
    prenom: t.prenom,
    nom: t.nom,
    email: typeof t.email === "string" ? t.email : "",
    ecole:
      ecole && typeof ecole.code === "string" && typeof ecole.nom === "string"
        ? { code: ecole.code, nom: ecole.nom }
        : undefined,
  };
}

/** Initiales affichées dans l'avatar (« Paul Mbida » -> « PM »). */
export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toUpperCase();
}

export type EcoleCourante = {
  id: number;
  code: string;
  nom: string;
  /** Identifiant IANA (Africa/Douala) : sert à afficher les dates. */
  fuseauHoraire: string;
};

export type AffectationResume = {
  role: string;
  typePerimetre: "ECOLE" | "CYCLE" | "NIVEAU";
  perimetre?: string;
  /** [Proposition] période de l'affectation (dates ISO), affichée sur l'écran « Vos accès ». */
  debut?: string;
  fin?: string;
};

/** Réponse de GET /moi : profil, permissions et jurys, pour adapter le menu. */
export type Moi = {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  /** Absent pour l'administrateur de la plateforme, qui n'appartient à aucune école. */
  ecole?: EcoleCourante;
  /** Codes de permission accordés par les rôles valides aujourd'hui (hors droits de jury). */
  permissions: string[];
  affectations: AffectationResume[];
  /** Délibérations où l'utilisateur est désigné, avec sa qualité (CU17). */
  jurys: DesignationJury[];
  doitChangerMotDePasse: boolean;
};

/** Utilisateur fictif de DELIBERA_SESSION_FICTIVE (développement seulement). */
export const MOI_FICTIF: Moi = {
  id: 0,
  nom: "Exemple",
  prenom: "Session",
  email: "session.fictive@exemple.cm",
  ecole: { id: 0, code: "ECO", nom: "École d'exemple", fuseauHoraire: "Africa/Douala" },
  permissions: [
    "REFERENTIEL_GERER",
    "REGLE_GERER",
    "PARAM_GERER",
    "UTILISATEUR_GERER",
    "ROLE_GERER",
    "JURY_CONSTITUER",
    "DONNEES_IMPORTER",
    "PREDELIB_LANCER",
    "RATTRAPAGE_SAISIR",
    "DOSSIER_CONSULTER",
    "PV_GENERER",
    "RECLAMATION_TRAITER",
    "STATS_CONSULTER",
    "AUDIT_CONSULTER",
  ],
  affectations: [{ role: "Gestionnaire académique", typePerimetre: "ECOLE" }],
  jurys: [{ deliberationId: 1, qualite: "PRESIDENT" }],
  doitChangerMotDePasse: false,
};

/** Libellé du rôle principal, affiché sous le nom dans la barre supérieure. */
export function libelleRole(moi: Moi): string {
  if (!moi.ecole) return "Administrateur de la plateforme";
  return moi.affectations[0]?.role ?? (moi.jurys.length > 0 ? "Membre du jury" : "Utilisateur");
}
