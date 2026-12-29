import "server-only";

import type {
  DonneesCopie,
  DonneesNouveauRole,
  DonneesRole,
  PermissionResponse,
  RoleResponse,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : de quoi essayer l'écran
 * sans l'API, avec les formes de ses réponses. Les permissions et les rôles prédéfinis reprennent
 * la migration V5 de l'API (codes, libellés, modules) ; le rôle personnalisé est inventé. Les
 * modifications vivent en mémoire jusqu'au redémarrage du serveur de développement.
 */

/** Comme GET /permissions : triées par module puis par code, sans ECOLE_GERER. */
export const PERMISSIONS_FICTIVES: PermissionResponse[] = [
  { code: "ROLE_GERER", libelle: "Gérer les rôles et les permissions", module: "M1" },
  { code: "UTILISATEUR_GERER", libelle: "Gérer les utilisateurs", module: "M1" },
  { code: "REFERENTIEL_GERER", libelle: "Gérer le référentiel et les maquettes", module: "M3" },
  {
    code: "PARAM_GERER",
    libelle: "Gérer les paramètres de délibération et de l'école",
    module: "M4",
  },
  { code: "REGLE_GERER", libelle: "Gérer les règles de passage", module: "M4" },
  { code: "DONNEES_IMPORTER", libelle: "Importer les notes et les étudiants", module: "M5" },
  { code: "RATTRAPAGE_SAISIR", libelle: "Saisir les notes de rattrapage", module: "M5" },
  { code: "DELIB_VALIDER", libelle: "Valider et clôturer une délibération", module: "M7" },
  { code: "DOSSIER_CONSULTER", libelle: "Consulter les dossiers des étudiants", module: "M7" },
  { code: "DOSSIER_STATUER", libelle: "Statuer sur les dossiers en séance", module: "M7" },
  { code: "JURY_CONSTITUER", libelle: "Constituer les jurys", module: "M7" },
  { code: "PREDELIB_LANCER", libelle: "Lancer la pré-délibération", module: "M7" },
  { code: "RECLAMATION_TRAITER", libelle: "Traiter les réclamations", module: "M7" },
  {
    code: "REOUVERTURE_AUTORISER",
    libelle: "Autoriser la réouverture d'une délibération",
    module: "M7",
  },
  { code: "PV_GENERER", libelle: "Générer et signer les procès-verbaux", module: "M8" },
  { code: "STATS_CONSULTER", libelle: "Consulter les statistiques", module: "M8" },
  { code: "AUDIT_CONSULTER", libelle: "Consulter le journal d'audit", module: "M9" },
  {
    code: "ETUDIANT_ACCES_GERER",
    libelle: "Gérer les accès des étudiants au portail",
    module: "M10",
  },
];

/** Un rôle fictif sait s'il est attribué : l'API refuse alors sa suppression (ROLE_ATTRIBUE). */
type RoleFictif = RoleResponse & { attribue: boolean };

let roles: RoleFictif[] = [
  {
    id: 2,
    code: "ADMIN_ECOLE",
    libelle: "Administrateur d'école",
    predefini: true,
    attribue: true,
    permissions: [
      "REFERENTIEL_GERER",
      "PARAM_GERER",
      "UTILISATEUR_GERER",
      "ROLE_GERER",
      "JURY_CONSTITUER",
      "STATS_CONSULTER",
      "AUDIT_CONSULTER",
    ],
  },
  {
    id: 3,
    code: "GESTIONNAIRE_ACADEMIQUE",
    libelle: "Gestionnaire académique",
    predefini: true,
    attribue: true,
    permissions: [
      "REGLE_GERER",
      "DONNEES_IMPORTER",
      "PREDELIB_LANCER",
      "RATTRAPAGE_SAISIR",
      "DOSSIER_CONSULTER",
      "PV_GENERER",
      "RECLAMATION_TRAITER",
      "STATS_CONSULTER",
    ],
  },
  {
    id: 4,
    code: "AUDITEUR",
    libelle: "Auditeur",
    predefini: true,
    attribue: true,
    permissions: ["DOSSIER_CONSULTER", "STATS_CONSULTER", "AUDIT_CONSULTER"],
  },
  {
    id: 52,
    code: "RESPONSABLE_CYCLE",
    libelle: "Responsable de cycle",
    predefini: false,
    attribue: true,
    permissions: [
      "REGLE_GERER",
      "PARAM_GERER",
      "JURY_CONSTITUER",
      "DONNEES_IMPORTER",
      "RATTRAPAGE_SAISIR",
      "PREDELIB_LANCER",
      "DOSSIER_CONSULTER",
      "PV_GENERER",
      "RECLAMATION_TRAITER",
      "STATS_CONSULTER",
    ],
  },
];

let prochainId = 100;

function versReponse({ attribue: _attribue, ...role }: RoleFictif): RoleResponse {
  return role;
}

/** Comme GET /roles : prédéfinis puis rôles de l'école. */
export function rolesFictifs(): RoleResponse[] {
  return roles.map(versReponse);
}

export type EchecFictif = "INTROUVABLE" | "PREDEFINI" | "CODE_PRIS" | "ATTRIBUE";

function codePris(code: string): boolean {
  return roles.some((r) => r.code === code.toUpperCase());
}

/** Simule POST /roles ; « CODE_PRIS » si un rôle de l'école ou prédéfini a déjà ce code. */
export function creerRoleFictif(donnees: DonneesNouveauRole): RoleResponse | "CODE_PRIS" {
  if (codePris(donnees.code)) return "CODE_PRIS";
  const role: RoleFictif = {
    id: prochainId++,
    code: donnees.code.toUpperCase(),
    libelle: donnees.libelle,
    predefini: false,
    attribue: false,
    permissions: [...donnees.permissions],
  };
  roles = [...roles, role];
  return versReponse(role);
}

export function modifierRoleFictif(id: number, donnees: DonneesRole): EchecFictif | undefined {
  const role = roles.find((r) => r.id === id);
  if (!role) return "INTROUVABLE";
  if (role.predefini) return "PREDEFINI";
  roles = roles.map((r) =>
    r.id === id ? { ...r, libelle: donnees.libelle, permissions: [...donnees.permissions] } : r,
  );
  return undefined;
}

export function supprimerRoleFictif(id: number): EchecFictif | undefined {
  const role = roles.find((r) => r.id === id);
  if (!role) return "INTROUVABLE";
  if (role.predefini) return "PREDEFINI";
  if (role.attribue) return "ATTRIBUE";
  roles = roles.filter((r) => r.id !== id);
  return undefined;
}

/** Simule POST /roles/{id}/duplication : copie des permissions sous un nouveau code. */
export function dupliquerRoleFictif(
  id: number,
  copie: DonneesCopie,
): RoleResponse | "INTROUVABLE" | "CODE_PRIS" {
  const source = roles.find((r) => r.id === id);
  if (!source) return "INTROUVABLE";
  return creerRoleFictif({ ...copie, permissions: source.permissions });
}
