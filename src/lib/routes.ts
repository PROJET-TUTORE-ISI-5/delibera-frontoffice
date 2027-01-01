/**
 * Chemins du client web, sans le basePath (/app) : Next.js l'ajoute lui-même aux liens et aux
 * redirections. Les libellés des URL sont en français, comme le vocabulaire des cahiers.
 */
export const ROUTES = {
  accueil: "/",
  /** Page d'accueil publique (couverture) : point d'entrée d'un visiteur sans session. */
  bienvenue: "/bienvenue",
  connexion: "/connexion",
  codeConnexion: "/connexion/code",
  plusDAcces: "/connexion/code/plus-d-acces",
  connexionGoogle: "/connexion/google",
  retourGoogle: "/connexion/google/retour",
  finGoogle: "/connexion/google/termine",
  motDePasseOublie: "/mot-de-passe-oublie",
  reinitialisation: "/reinitialisation",
  activation: "/activation",
  /** Réponse à une invitation dans une autre école (décision 0044 de l'API), lien de 7 jours. */
  invitation: "/invitation",
  /** Étape CHANGEMENT_MOT_DE_PASSE de la connexion (mot de passe provisoire), avant la session. */
  changerMotDePasse: "/connexion/mot-de-passe",
  /** Étape ENROLEMENT_TOTP : enregistrer l'application d'authentification, avant la session. */
  enrolement: "/connexion/application",
  vosAcces: "/mon-compte/acces",
  /** Adresse générale (décision 0053 de l'API) : choix de l'école d'un compte à plusieurs écoles. */
  choixEcole: "/mon-compte/ecoles",
  /** « Mon compte » : informations, mot de passe, application d'authentification, sessions. */
  monCompte: "/mon-compte",
  deliberations: "/deliberations",
  /** Création d'une délibération (M7, CU04). */
  nouvelleDeliberation: "/deliberations/nouvelle",
  /** Délibérations clôturées, par année, en lecture seule. */
  deliberationsPrecedentes: "/deliberations/precedentes",
  /** Composition des jurys de toutes les délibérations (CU17). */
  jurys: "/jurys",
  importation: "/import",
  /** Historique des imports (M5, CU03). */
  historiqueImports: "/import/historique",
  referentiel: "/referentiel",
  regles: "/regles",
  /** Éditeur d'une nouvelle règle de passage (M4, CU02). */
  nouvelleRegle: "/regles/nouvelle",
  parametres: "/parametres",
  /** Éditeur d'un nouveau jeu de paramètres de délibération (M4, CU13). */
  nouveauJeuParametres: "/parametres/nouveau",
  /** Onglet « École » de « Règles et paramètres » : l'administrateur d'école règle son école. */
  parametresEcole: "/parametres/ecole",
  statistiques: "/statistiques",
  /** Codes d'activation du portail étudiant (décision 0048 de l'API). */
  accesEtudiants: "/acces-etudiants",
  audit: "/audit",
  utilisateurs: "/utilisateurs",
  roles: "/roles",
  /** Tableau de bord de la console de la plateforme (M2, ECOLE_GERER). */
  plateforme: "/plateforme",
  ecoles: "/plateforme/ecoles",
  /** Espace étudiant (décision 0048 de l'API) : sa propre session, hors de l'espace du personnel. */
  etudiant: "/etudiant",
  connexionEtudiant: "/etudiant/connexion",
  activationEtudiant: "/etudiant/activation",
  dettesEtudiant: "/etudiant/dettes",
  reclamationsEtudiant: "/etudiant/reclamations",
} as const;

/** Pages de l'espace étudiant, gardées par sa propre session dans proxy.ts. */
export function estRouteEtudiant(chemin: string): boolean {
  return chemin === ROUTES.etudiant || chemin.startsWith(`${ROUTES.etudiant}/`);
}

/** Pages de l'espace étudiant accessibles sans session. */
export function estRoutePubliqueEtudiant(chemin: string): boolean {
  return chemin === ROUTES.connexionEtudiant || chemin === ROUTES.activationEtudiant;
}

/** Relevé de notes d'une année publiée, servi par le Route Handler de l'espace étudiant. */
export function routeReleveEtudiant(situationId: number): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/etudiant/releve/${situationId}`;
}

/** Fiche d'une école cliente dans la console (M2). */
export function routeFicheEcole(id: number): string {
  return `${ROUTES.ecoles}/${id}`;
}

/** Une version d'une règle de passage (M4) : brouillon à reprendre, règle active, archive. */
export function routeRegle(id: number): string {
  return `${ROUTES.regles}/${id}`;
}

/** Une version d'un jeu de paramètres de délibération (M4). */
export function routeJeuParametres(id: number): string {
  return `${ROUTES.parametres}/${id}`;
}

/** Pages accessibles sans session (CU00, CU18, activation d'un compte CU12). */
export const ROUTES_PUBLIQUES: readonly string[] = [
  ROUTES.bienvenue,
  ROUTES.connexion,
  ROUTES.codeConnexion,
  ROUTES.motDePasseOublie,
  ROUTES.reinitialisation,
  ROUTES.activation,
  ROUTES.invitation,
];

export function estRoutePublique(chemin: string): boolean {
  return ROUTES_PUBLIQUES.some((r) => chemin === r || chemin.startsWith(`${r}/`));
}

/**
 * Adresse de retour après connexion (?suite=…). N'accepte qu'un chemin interne au client web,
 * pour qu'un lien piégé ne puisse pas renvoyer l'utilisateur vers un autre site.
 */
export function suiteSure(suite: string | null | undefined): string {
  if (!suite || !suite.startsWith("/") || suite.startsWith("//") || suite.includes("\\")) {
    return ROUTES.accueil;
  }
  if (estRoutePublique(suite.split("?")[0] ?? "")) return ROUTES.accueil;
  return suite;
}

/**
 * Où aller après le retour de Google (page /connexion/google/termine) : l'écran du code ou la
 * connexion (refus signalé) sont permis en plus des chemins acceptés par `suiteSure`.
 */
export function destinationApresGoogle(vers: string | null | undefined): string {
  const chemin = (vers ?? "").split("?")[0];
  if (vers && (chemin === ROUTES.codeConnexion || chemin === ROUTES.connexion)) return vers;
  return suiteSure(vers);
}

/** Pages réservées aux visiteurs sans session : un utilisateur connecté est renvoyé à l'accueil. */
export function estRouteVisiteur(chemin: string): boolean {
  return chemin === ROUTES.connexion || chemin === ROUTES.bienvenue;
}

/** Première valeur d'un paramètre d'adresse (`?suite=…`, `?jeton=…`) ; chaîne vide s'il manque. */
export function valeurParametre(valeur: string | string[] | undefined): string {
  return (Array.isArray(valeur) ? valeur[0] : valeur) ?? "";
}
