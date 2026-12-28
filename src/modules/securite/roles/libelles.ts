import type { TraducteurLibre } from "@/i18n/cles";

import type { PermissionResponse, RoleResponse } from "./types";

/** Réservée à l'administration de la plateforme : jamais proposée à une école (CU16, BNF13). */
export const PERMISSION_PLATEFORME = "ECOLE_GERER";

/**
 * « Délibération et jury » pour M7 (noms des modules du cahier de conception, tableau 5 ;
 * catalogue « modules », décision 0019) ; un module inconnu garde son code.
 */
export function nomModule(t: TraducteurLibre, module: string): string {
  const cle = `modules.${module}` as never;
  return t.has(cle) ? t(cle) : module;
}

export type GroupePermissions = {
  /** Titre du groupe (nom du module). */
  groupe: string;
  module: string;
  permissions: PermissionResponse[];
};

/** Regroupe les permissions par module, dans l'ordre de l'API (module, puis code), sans ECOLE_GERER. */
export function grouperPermissions(
  t: TraducteurLibre,
  permissions: readonly PermissionResponse[],
): GroupePermissions[] {
  const groupes: GroupePermissions[] = [];
  for (const p of permissions) {
    if (p.code === PERMISSION_PLATEFORME) continue;
    const g = groupes.find((x) => x.module === p.module);
    if (g) g.permissions.push(p);
    else groupes.push({ groupe: nomModule(t, p.module), module: p.module, permissions: [p] });
  }
  return groupes;
}

/**
 * Répartit les groupes sur deux colonnes (maquette), sans couper un groupe : la première prend
 * des groupes tant qu'elle ne dépasse pas la moitié des permissions (arrondie au-dessus).
 */
export function repartirEnColonnes(
  groupes: readonly GroupePermissions[],
): [GroupePermissions[], GroupePermissions[]] {
  const total = groupes.reduce((n, g) => n + g.permissions.length, 0);
  const moitie = Math.ceil(total / 2);
  const gauche: GroupePermissions[] = [];
  let i = 0;
  let n = 0;
  while (
    i < groupes.length &&
    (gauche.length === 0 || n + groupes[i].permissions.length <= moitie)
  ) {
    n += groupes[i].permissions.length;
    gauche.push(groupes[i++]);
  }
  return [gauche, groupes.slice(i)];
}

/** Garde seulement les permissions proposées (une ancienne ou ECOLE_GERER ne repart jamais). */
export function permissionsProposees(
  codes: readonly string[],
  permissions: readonly PermissionResponse[],
): string[] {
  const proposees = new Set(
    permissions.filter((p) => p.code !== PERMISSION_PLATEFORME).map((p) => p.code),
  );
  return [...new Set(codes)].filter((c) => proposees.has(c));
}

/**
 * Sous le nom, dans la liste : « Prédéfini · 7 permissions ». L'API ne dit pas combien de comptes
 * portent un rôle (SPEC.md du module, besoins envers l'API).
 */
export function resumeRole(
  t: TraducteurLibre,
  role: Pick<RoleResponse, "predefini" | "permissions">,
): string {
  return t(
    "securite.roles.resume" as never,
    { predefini: role.predefini ? "oui" : "non", nombre: role.permissions.length } as never,
  );
}

/** Sous le titre de l'éditeur : « Code AUDITEUR · livré avec la plateforme, non modifiable ». */
export function sousTitreRole(
  t: TraducteurLibre,
  role: Pick<RoleResponse, "predefini" | "code">,
): string {
  const cle = role.predefini ? "securite.roles.sousTitrePredefini" : "securite.roles.sousTitre";
  return t(cle as never, { code: role.code } as never);
}

/** « 10 permissions sur 17 accordées. » */
export function compteurPermissions(t: TraducteurLibre, accordees: number, total: number): string {
  return t("securite.roles.compteur" as never, { accordees, total } as never);
}

/** Les rôles prédéfinis d'abord, puis les rôles personnalisés par libellé. */
export function trierRoles(roles: readonly RoleResponse[]): RoleResponse[] {
  return [...roles].sort((a, b) =>
    a.predefini !== b.predefini
      ? a.predefini
        ? -1
        : 1
      : a.predefini
        ? 0
        : a.libelle.localeCompare(b.libelle, "fr"),
  );
}
