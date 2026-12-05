import "server-only";

import type { DonneesRole, PermissionResponse, RoleResponse } from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : de quoi construire et
 * essayer l'écran avant que l'API expose /roles et /permissions. Les libellés et regroupements des
 * permissions reprennent la maquette « Utilisateurs – rôles et permissions ». Les modifications
 * vivent en mémoire jusqu'au redémarrage du serveur de développement.
 */

export const PERMISSIONS_FICTIVES: PermissionResponse[] = [
  {
    code: "REFERENTIEL_GERER",
    libelle: "Paramétrer le référentiel académique",
    groupe: "Référentiel et règles",
  },
  { code: "REGLE_GERER", libelle: "Gérer les règles de passage", groupe: "Référentiel et règles" },
  {
    code: "PARAM_GERER",
    libelle: "Gérer les paramètres de délibération",
    groupe: "Référentiel et règles",
  },
  { code: "UTILISATEUR_GERER", libelle: "Gérer les comptes et leurs rôles", groupe: "Accès" },
  { code: "ROLE_GERER", libelle: "Gérer les rôles et les permissions", groupe: "Accès" },
  { code: "JURY_CONSTITUER", libelle: "Constituer le jury", groupe: "Accès" },
  { code: "DONNEES_IMPORTER", libelle: "Importer les données", groupe: "Données" },
  { code: "RATTRAPAGE_SAISIR", libelle: "Saisir les résultats de rattrapage", groupe: "Données" },
  { code: "PREDELIB_LANCER", libelle: "Lancer la pré-délibération", groupe: "Délibération" },
  {
    code: "DOSSIER_CONSULTER",
    libelle: "Consulter les situations et propositions",
    groupe: "Délibération",
  },
  { code: "DOSSIER_STATUER", libelle: "Statuer et relever une note d’EC", groupe: "Délibération" },
  { code: "DELIB_VALIDER", libelle: "Valider et clôturer la délibération", groupe: "Délibération" },
  { code: "PV_GENERER", libelle: "Générer le PV et les listes", groupe: "Délibération" },
  {
    code: "RECLAMATION_TRAITER",
    libelle: "Enregistrer et instruire une réclamation",
    groupe: "Délibération",
  },
  { code: "REOUVERTURE_AUTORISER", libelle: "Autoriser la réouverture", groupe: "Délibération" },
  { code: "STATS_CONSULTER", libelle: "Consulter les statistiques", groupe: "Suivi" },
  { code: "AUDIT_CONSULTER", libelle: "Consulter le journal d’audit", groupe: "Suivi" },
];

const TOUTES = PERMISSIONS_FICTIVES.map((p) => p.code);

let roles: RoleResponse[] = [
  {
    id: 1,
    code: "ADMIN_ECOLE",
    libelle: "Administrateur d’école",
    predefini: true,
    nombreComptes: 2,
    permissions: TOUTES,
  },
  {
    id: 2,
    code: "GESTIONNAIRE",
    libelle: "Gestionnaire académique",
    predefini: true,
    nombreComptes: 31,
    permissions: TOUTES.filter(
      (c) => !["UTILISATEUR_GERER", "ROLE_GERER", "AUDIT_CONSULTER"].includes(c),
    ),
  },
  {
    id: 3,
    code: "AUDITEUR",
    libelle: "Auditeur",
    predefini: true,
    nombreComptes: 6,
    permissions: ["DOSSIER_CONSULTER", "STATS_CONSULTER", "AUDIT_CONSULTER"],
  },
  {
    id: 4,
    code: "RESPONSABLE_CYCLE",
    libelle: "Responsable de cycle",
    predefini: false,
    nombreComptes: 3,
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
    creeLe: "2026-10-02T08:30:00Z",
    creePar: "P. Mbida",
  },
];

let prochainId = 100;

export function rolesFictifs(): RoleResponse[] {
  return roles;
}

function libelleDejaPris(libelle: string, sauf?: number): boolean {
  const cle = libelle.toLocaleLowerCase("fr");
  return roles.some((r) => r.id !== sauf && r.libelle.toLocaleLowerCase("fr") === cle);
}

function codeDepuis(libelle: string): string {
  return libelle
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/** `undefined` si le libellé est déjà pris. */
export function creerRoleFictif(donnees: DonneesRole): RoleResponse | undefined {
  if (libelleDejaPris(donnees.libelle)) return undefined;
  const role: RoleResponse = {
    id: prochainId++,
    code: codeDepuis(donnees.libelle),
    libelle: donnees.libelle,
    predefini: false,
    nombreComptes: 0,
    permissions: [...donnees.permissions],
    creeLe: new Date().toISOString(),
    creePar: "Vous",
  };
  roles = [...roles, role];
  return role;
}

export type EchecFictif = "INTROUVABLE" | "PREDEFINI" | "LIBELLE_PRIS" | "ATTRIBUE";

export function modifierRoleFictif(id: number, donnees: DonneesRole): EchecFictif | undefined {
  const role = roles.find((r) => r.id === id);
  if (!role) return "INTROUVABLE";
  if (role.predefini) return "PREDEFINI";
  if (libelleDejaPris(donnees.libelle, id)) return "LIBELLE_PRIS";
  roles = roles.map((r) =>
    r.id === id ? { ...r, libelle: donnees.libelle, permissions: [...donnees.permissions] } : r,
  );
  return undefined;
}

export function supprimerRoleFictif(id: number): EchecFictif | undefined {
  const role = roles.find((r) => r.id === id);
  if (!role) return "INTROUVABLE";
  if (role.predefini) return "PREDEFINI";
  if (role.nombreComptes > 0) return "ATTRIBUE";
  roles = roles.filter((r) => r.id !== id);
  return undefined;
}

export function dupliquerRoleFictif(id: number): RoleResponse | undefined {
  const source = roles.find((r) => r.id === id);
  if (!source) return undefined;
  let libelle = `Copie de ${source.libelle}`;
  for (let n = 2; libelleDejaPris(libelle); n++) libelle = `Copie de ${source.libelle} (${n})`;
  return creerRoleFictif({ libelle, permissions: source.permissions });
}
