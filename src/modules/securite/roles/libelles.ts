import { FUSEAU_PAR_DEFAUT, formaterDateLongue } from "@/lib/format";

import type { PermissionResponse, RoleResponse } from "./types";

/** Réservée à l'administration de la plateforme : jamais proposée à une école (CU16, BNF13). */
export const PERMISSION_PLATEFORME = "ECOLE_GERER";

export type GroupePermissions = { groupe: string; permissions: PermissionResponse[] };

/** Regroupe les permissions dans l'ordre de l'API, sans ECOLE_GERER. */
export function grouperPermissions(
  permissions: readonly PermissionResponse[],
): GroupePermissions[] {
  const groupes: GroupePermissions[] = [];
  for (const p of permissions) {
    if (p.code === PERMISSION_PLATEFORME) continue;
    const g = groupes.find((x) => x.groupe === p.groupe);
    if (g) g.permissions.push(p);
    else groupes.push({ groupe: p.groupe, permissions: [p] });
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

export function nombreDeComptes(n: number): string {
  return `${n} compte${n > 1 ? "s" : ""}`;
}

/** Sous le nom, dans la liste : « Prédéfini · 2 comptes ». */
export function resumeRole(role: Pick<RoleResponse, "predefini" | "nombreComptes">): string {
  return `${role.predefini ? "Prédéfini" : "Personnalisé"} · ${nombreDeComptes(role.nombreComptes)}`;
}

/** Sous le titre de l'éditeur : « Attribué à 3 comptes · créé le 2 octobre 2026 par P. Mbida ». */
export function sousTitreRole(
  role: Pick<RoleResponse, "predefini" | "nombreComptes" | "creeLe" | "creePar">,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const attribution =
    role.nombreComptes === 0
      ? "Attribué à aucun compte"
      : `Attribué à ${nombreDeComptes(role.nombreComptes)}`;
  if (role.predefini) return `${attribution} · livré avec la plateforme, non modifiable`;
  if (!role.creeLe) return attribution;
  const creation = `créé le ${formaterDateLongue(role.creeLe, fuseau)}`;
  return `${attribution} · ${role.creePar ? `${creation} par ${role.creePar}` : creation}`;
}

/** « 10 permissions sur 17 accordées. » */
export function compteurPermissions(accordees: number, total: number): string {
  const s = accordees > 1 ? "s" : "";
  return `${accordees} permission${s} sur ${total} accordée${s}.`;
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
