import type { DesignationJury } from "@/lib/permissions";

/**
 * Contrat des routes /api/v1/auth/** de delibera-core-api (M1), d'après le Swagger
 * (http://<EC2_HOST>/v3/api-docs, étiquette « M1 – Sécurité et accès ») et les records AuthDto.
 * GET /api/v1/moi (`MonCompteReponse`) est lu par `moiDepuisApi` ; les actions de « Mon compte »
 * (/api/v1/moi/…) ont leurs types dans mon-compte/types.ts.
 */

/** Étape qui reste à franchir avant l'ouverture de la session (enum EtapeConnexion). */
/** Étapes servies par la page « Vérification en deux étapes » (/auth/code). */
export const ETAPES_CODE = ["CODE_TOTP", "CODE_EMAIL"] as const;

/** CODE_EMAIL : compte sans application d'authentification, code reçu par e-mail (décision 0038). */
export type EtapeConnexion =
  "CODE_TOTP" | "CODE_EMAIL" | "CHANGEMENT_MOT_DE_PASSE" | "ENROLEMENT_TOTP";

/** Identité de la personne, donnée seulement après la vérification du mot de passe. */
export type IdentiteConnexion = {
  prenom?: string;
  nom?: string;
  email?: string;
  nomEcole?: string;
  sigleEcole?: string;
};

/** Jeton d'accès (corps) ; le jeton de renouvellement est dans le cookie de l'API, jamais ici. */
export type JetonsReponse = { jetonAcces: string; expireDans: number };

/**
 * Réponse de /auth/connexion, /auth/activation, /auth/code, /auth/mot-de-passe-initial et
 * /auth/enrolement/confirmation : session ouverte, ou étape suivante avec son jeton.
 */
export type ConnexionReponse = {
  statut: "SESSION_OUVERTE" | "ETAPE_REQUISE";
  /** Présent si statut = SESSION_OUVERTE. */
  session?: JetonsReponse;
  /** Présents si statut = ETAPE_REQUISE. */
  etape?: EtapeConnexion;
  jetonEtape?: string;
  /** Validité du jeton d'étape, en secondes (5 min). */
  jetonEtapeExpireDans?: number;
  identite?: IdentiteConnexion;
  /** Essais restants avant le verrouillage, pour l'étape CODE_TOTP. */
  tentativesRestantes?: number;
};

/** Réponse de /auth/enrolement : le client dessine le QR code de `uri` (otpauth://totp/…). */
export type EnrolementTotp = { secret: string; uri: string };

export type ConnexionRequete = { email: string; motDePasse: string };
export type ActivationRequete = { jeton: string; motDePasse: string };
export type MotDePasseOublieRequete = { email: string };
export type ReinitialisationRequete = { jeton: string; nouveauMotDePasse: string };
export type CodeRequete = { jetonEtape: string; code: string };
export type MotDePasseInitialRequete = { jetonEtape: string; nouveauMotDePasse: string };
export type JetonEtapeRequete = { jetonEtape: string };

/** Personne dont le mot de passe vient d'être vérifié (jamais avant : planche « règles de confidentialité »). */
export type Titulaire = {
  prenom: string;
  nom: string;
  email: string;
  /** École de rattachement : sigle (SJI) et nom (Saint Jean Ingénieur). */
  ecole?: { code: string; nom: string };
};

/**
 * Parcours qui a mené à l'étape : connexion ordinaire, ou première connexion avec le lien
 * d'activation (CU12), qui se termine sur « Vos accès ».
 */
export type Parcours = "connexion" | "activation";

/** Étape en cours, gardée dans le cookie httpOnly delibera_etape (modules/securite/etape.ts). */
export type EtapeEnCours = {
  etape: EtapeConnexion;
  jetonEtape: string;
  parcours: Parcours;
  titulaire?: Titulaire;
  tentativesRestantes?: number;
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
 * Source : README du module securite de delibera-core-api, « Codes d'erreur ».
 */
export const CODES_SECURITE = {
  /** 401, réponse neutre : adresse inconnue, mot de passe faux, compte non activé ou verrouillé. */
  IDENTIFIANTS_INVALIDES: "IDENTIFIANTS_INVALIDES",
  /** 403, bon mot de passe, compte désactivé : écran dédié, sans motif. */
  COMPTE_DESACTIVE: "COMPTE_DESACTIVE",
  /** 403, bon mot de passe, école suspendue : écran dédié. */
  ECOLE_SUSPENDUE: "ECOLE_SUSPENDUE",
  /** 403, bon mot de passe, compte de la plateforme hors de la console (décision 0054). */
  CONSOLE_REQUISE: "CONSOLE_REQUISE",
  /** 403, bon mot de passe, compte d'école sur la console (décision 0054). */
  CONSOLE_RESERVEE: "CONSOLE_RESERVEE",
  /**
   * 423, code TOTP faux de trop ; dans « Mon compte », aussi le 5e mot de passe actuel ou code
   * faux, et toute action pendant un verrouillage. Extension : verrouilleJusqua (UTC, sans fuseau).
   */
  COMPTE_VERROUILLE: "COMPTE_VERROUILLE",
  /** 422, code TOTP ou code e-mail faux. Extension : tentativesRestantes. */
  CODE_INVALIDE: "CODE_INVALIDE",
  /** 429, nouveau code e-mail demandé moins de 45 s après le précédent. Extension : secondesRestantes. */
  RENVOI_TROP_TOT: "RENVOI_TROP_TOT",
  /** 409, « Mon compte » : activation demandée par un compte qui a déjà une application. */
  APPLICATION_DEJA_ENREGISTREE: "APPLICATION_DEJA_ENREGISTREE",
  /** 401, jeton d'étape absent, expiré (5 min), consommé, révoqué ou d'une autre étape. */
  JETON_ETAPE_INVALIDE: "JETON_ETAPE_INVALIDE",
  /** 409, confirmation de l'enrôlement sans QR code demandé. */
  ENROLEMENT_NON_DEMARRE: "ENROLEMENT_NON_DEMARRE",
  /** 401, lien d'activation ou de réinitialisation inconnu, expiré ou déjà utilisé. */
  LIEN_INVALIDE: "LIEN_INVALIDE",
  /** 422, politique de mot de passe. Extension : reglesNonRespectees. */
  MOT_DE_PASSE_NON_CONFORME: "MOT_DE_PASSE_NON_CONFORME",
  /** [Proposition] Adresse Google rattachée à aucun compte. Extension : email (adresse Google). */
  COMPTE_GOOGLE_NON_RATTACHE: "COMPTE_GOOGLE_NON_RATTACHE",
  /** 422, « Mon compte » : mot de passe actuel faux (compte dans les 5 échecs du verrouillage). */
  MOT_DE_PASSE_ACTUEL_INCORRECT: "MOT_DE_PASSE_ACTUEL_INCORRECT",
  /** 409, « Mon compte » : changement d'application sans application enregistrée. */
  AUCUNE_APPLICATION_AUTHENTIFICATION: "AUCUNE_APPLICATION_AUTHENTIFICATION",
} as const;

/** Écran dédié affiché après la vérification du mot de passe (ou du compte Google). */
export type EcranRefus =
  | { type: "desactive"; titulaire?: Titulaire }
  | { type: "suspendue"; titulaire?: Titulaire }
  | { type: "verrouille"; titulaire?: Titulaire; deverrouillageA?: string }
  /** Décision 0054 de l'API : compte de la plateforme hors de la console, ou l'inverse. */
  | { type: "console-requise" | "console-reservee"; titulaire?: Titulaire; adresse?: string };

/** Issue d'une connexion avec Google signalée à la page de connexion (cookie très court). */
export type IssueGoogleAffichee =
  | { type: "non-rattache"; email: string }
  | { type: "desactive" | "suspendue"; titulaire?: Titulaire }
  | { type: "echec" };

/** Titulaire à afficher, d'après l'identité renvoyée par l'API (IdentiteConnexion). */
export function titulaireDe(identite: unknown): Titulaire | undefined {
  if (typeof identite !== "object" || identite === null) return undefined;
  const i = identite as Record<string, unknown>;
  if (typeof i.prenom !== "string" || typeof i.nom !== "string") return undefined;
  return {
    prenom: i.prenom,
    nom: i.nom,
    email: typeof i.email === "string" ? i.email : "",
    // L'administrateur de la plateforme n'a pas d'école.
    ecole:
      typeof i.sigleEcole === "string" && typeof i.nomEcole === "string"
        ? { code: i.sigleEcole, nom: i.nomEcole }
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
  /** Adresse de son espace web (https://<code>.delibera.space, décision 0053 de l'API). */
  adresse?: string;
};

export type AffectationResume = {
  role: string;
  typePerimetre: "ECOLE" | "CYCLE" | "NIVEAU";
  perimetre?: string;
  /** [Proposition] période de l'affectation (dates ISO), affichée sur l'écran « Vos accès ». */
  debut?: string;
  fin?: string;
};

/**
 * Utilisateur connecté, tel que l'interface l'utilise. Construit à partir de GET /moi
 * (`MonCompteReponse` du Swagger) par `moiDepuisApi`.
 */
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
  /** Création du compte (instant UTC), pour « Mon compte ». */
  creeLe?: string;
  /** Dernier changement du mot de passe (instant UTC) ; absent s'il n'a jamais changé. */
  motDePasseModifieLe?: string;
  /** Double authentification : exigée par l'école, et date d'enregistrement de l'application. */
  doubleAuthentification?: { exigee: boolean; enregistreeLe?: string };
  /** Autres écoles où le compte peut travailler, par nom : sélecteur de la barre (0044). */
  autresEcoles: EcoleAccessible[];
};

/** École proposée par le sélecteur de la barre supérieure (décision 0044 de l'API). */
export type EcoleAccessible = {
  id: number;
  code: string;
  nom: string;
  /** Adresse de son espace web (décision 0053 de l'API) : le sélecteur y conduit. */
  adresse?: string;
};

const TYPES_PERIMETRE = ["ECOLE", "CYCLE", "NIVEAU"] as const;
const QUALITES_JURY = ["PRESIDENT", "MEMBRE"] as const;

/** Adresse d'une école donnée par l'API : http(s) seulement, sans barre finale. */
function adresseHttps(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin + url.pathname.replace(/\/$/, "")
      : undefined;
  } catch {
    return undefined;
  }
}

function objet(v: unknown): Record<string, unknown> | undefined {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : undefined;
}

function texte(v: unknown): string | undefined {
  return typeof v === "string" && v !== "" ? v : undefined;
}

function liste(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/**
 * GET /moi (`MonCompteReponse` : `ecole { id, nom, sigle }`, `roles[{ code, libelle,
 * perimetre { type, id, libelle }, dateDebut, dateFin }]`, `permissions[]`, `jurys[]`) -> `Moi`.
 * L'API ne donne pas le fuseau de l'école : celui par défaut est pris. Le changement de mot de
 * passe imposé est une étape de la connexion (CHANGEMENT_MOT_DE_PASSE), pas un champ de /moi.
 */
export function moiDepuisApi(donnees: unknown, fuseauParDefaut: string): Moi {
  const d = objet(donnees) ?? {};
  const ecole = objet(d.ecole);
  const idEcole = ecole?.id;
  return {
    id: typeof d.id === "number" ? d.id : 0,
    nom: texte(d.nom) ?? "",
    prenom: texte(d.prenom) ?? "",
    email: texte(d.email) ?? "",
    ecole:
      ecole && typeof idEcole === "number"
        ? {
            id: idEcole,
            code: texte(ecole.sigle) ?? texte(ecole.nom) ?? "",
            nom: texte(ecole.nom) ?? texte(ecole.sigle) ?? "",
            fuseauHoraire: texte(ecole.fuseauHoraire) ?? fuseauParDefaut,
            ...(adresseHttps(ecole.adresse) ? { adresse: adresseHttps(ecole.adresse) } : {}),
          }
        : undefined,
    permissions: liste(d.permissions).filter((p): p is string => typeof p === "string"),
    affectations: liste(d.roles).flatMap((r): AffectationResume[] => {
      const role = objet(r);
      const perimetre = objet(role?.perimetre);
      const type = TYPES_PERIMETRE.find((t) => t === perimetre?.type) ?? "ECOLE";
      const libelle = texte(role?.libelle) ?? texte(role?.code);
      if (!libelle) return [];
      return [
        {
          role: libelle,
          typePerimetre: type,
          perimetre: texte(perimetre?.libelle),
          debut: texte(role?.dateDebut),
          fin: texte(role?.dateFin),
        },
      ];
    }),
    jurys: liste(d.jurys).flatMap((j): DesignationJury[] => {
      const jury = objet(j);
      const qualite = QUALITES_JURY.find((q) => q === jury?.qualite);
      return jury && typeof jury.deliberationId === "number" && qualite
        ? [{ deliberationId: jury.deliberationId, qualite }]
        : [];
    }),
    doitChangerMotDePasse: d.doitChangerMotDePasse === true,
    creeLe: texte(d.creeLe),
    motDePasseModifieLe: texte(d.motDePasseModifieLe),
    doubleAuthentification: {
      exigee: objet(d.doubleAuthentification)?.exigee === true,
      enregistreeLe: texte(objet(d.doubleAuthentification)?.enregistreeLe),
    },
    autresEcoles: liste(d.autresEcoles).flatMap((e): EcoleAccessible[] => {
      const ecole = objet(e);
      if (!ecole || typeof ecole.id !== "number") return [];
      const nom = texte(ecole.nom) ?? texte(ecole.sigle);
      if (!nom) return [];
      const adresse = adresseHttps(ecole.adresse);
      return [
        { id: ecole.id, code: texte(ecole.sigle) ?? nom, nom, ...(adresse ? { adresse } : {}) },
      ];
    }),
  };
}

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
    "ETUDIANT_ACCES_GERER",
    // Console de la plateforme (M2), pour l'essayer sans l'API : un vrai compte d'école ne l'a
    // jamais (BNF13).
    "ECOLE_GERER",
  ],
  affectations: [{ role: "Gestionnaire académique", typePerimetre: "ECOLE" }],
  // Président des délibérations fictives 1 et 3 (modules/deliberation/fictif.ts).
  jurys: [
    { deliberationId: 1, qualite: "PRESIDENT" },
    { deliberationId: 3, qualite: "PRESIDENT" },
  ],
  doitChangerMotDePasse: false,
  autresEcoles: [],
};

/**
 * Libellé du rôle principal, affiché sous le nom dans la barre supérieure : nom du rôle donné par
 * l'école, ou clé du catalogue à traduire (`lireTexte`, décision 0019).
 */
export function libelleRole(moi: Moi): string {
  if (!moi.ecole) return "securite.profils.plateforme";
  return (
    moi.affectations[0]?.role ??
    (moi.jurys.length > 0 ? "securite.profils.membreJury" : "securite.profils.utilisateur")
  );
}
