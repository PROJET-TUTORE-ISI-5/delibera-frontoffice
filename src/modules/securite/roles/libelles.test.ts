import { describe, expect, it } from "vitest";

import {
  compteurPermissions,
  grouperPermissions,
  permissionsProposees,
  repartirEnColonnes,
  resumeRole,
  sousTitreRole,
  trierRoles,
} from "./libelles";
import type { PermissionResponse, RoleResponse } from "./types";

function permission(code: string, groupe: string): PermissionResponse {
  return { code, libelle: code.toLowerCase(), groupe };
}

/** Les 17 permissions de la maquette, en cinq groupes (3, 3, 2, 7, 2). */
const MAQUETTE: PermissionResponse[] = [
  ...["A1", "A2", "A3"].map((c) => permission(c, "Référentiel et règles")),
  ...["B1", "B2", "B3"].map((c) => permission(c, "Accès")),
  ...["C1", "C2"].map((c) => permission(c, "Données")),
  ...["D1", "D2", "D3", "D4", "D5", "D6", "D7"].map((c) => permission(c, "Délibération")),
  ...["E1", "E2"].map((c) => permission(c, "Suivi")),
];

function role(partiel: Partial<RoleResponse>): RoleResponse {
  return {
    id: 1,
    code: "R",
    libelle: "Rôle",
    predefini: false,
    nombreComptes: 0,
    permissions: [],
    ...partiel,
  };
}

describe("grouperPermissions", () => {
  it("regroupe dans l'ordre de l'API et écarte ECOLE_GERER", () => {
    // Étant donné une liste qui contient, par erreur, la permission de la plateforme
    const liste = [permission("ECOLE_GERER", "Plateforme"), ...MAQUETTE];
    // Quand on la regroupe
    const groupes = grouperPermissions(liste);
    // Alors ECOLE_GERER n'apparaît pas et l'ordre des groupes est conservé
    expect(groupes.map((g) => g.groupe)).toEqual([
      "Référentiel et règles",
      "Accès",
      "Données",
      "Délibération",
      "Suivi",
    ]);
    expect(groupes.flatMap((g) => g.permissions).some((p) => p.code === "ECOLE_GERER")).toBe(false);
  });
});

describe("repartirEnColonnes", () => {
  it("reproduit les deux colonnes de la maquette sans couper un groupe", () => {
    const [gauche, droite] = repartirEnColonnes(grouperPermissions(MAQUETTE));
    expect(gauche.map((g) => g.groupe)).toEqual(["Référentiel et règles", "Accès", "Données"]);
    expect(droite.map((g) => g.groupe)).toEqual(["Délibération", "Suivi"]);
  });

  it("met toujours au moins un groupe dans la première colonne", () => {
    const [gauche, droite] = repartirEnColonnes(grouperPermissions(MAQUETTE.slice(8, 15)));
    expect(gauche).toHaveLength(1);
    expect(droite).toHaveLength(0);
  });
});

describe("permissionsProposees", () => {
  it("ne garde que les permissions proposées, sans doublon", () => {
    expect(permissionsProposees(["A1", "A1", "ECOLE_GERER", "INCONNUE"], MAQUETTE)).toEqual(["A1"]);
  });
});

describe("libellés d'un rôle", () => {
  it("résume un rôle dans la liste", () => {
    expect(resumeRole(role({ predefini: true, nombreComptes: 2 }))).toBe("Prédéfini · 2 comptes");
    expect(resumeRole(role({ nombreComptes: 1 }))).toBe("Personnalisé · 1 compte");
  });

  it("donne la création d'un rôle personnalisé dans le fuseau de l'école", () => {
    // Étant donné un rôle créé le 2 octobre 2026 à 8 h 30 UTC
    const r = role({ nombreComptes: 3, creeLe: "2026-10-02T08:30:00Z", creePar: "P. Mbida" });
    // Alors le sous-titre reprend la maquette
    expect(sousTitreRole(r, "Africa/Douala")).toBe(
      "Attribué à 3 comptes · créé le 2 octobre 2026 par P. Mbida",
    );
  });

  it("signale qu'un rôle prédéfini n'est pas modifiable", () => {
    expect(sousTitreRole(role({ predefini: true, nombreComptes: 0 }))).toBe(
      "Attribué à aucun compte · livré avec la plateforme, non modifiable",
    );
  });

  it("compte les permissions accordées", () => {
    expect(compteurPermissions(10, 17)).toBe("10 permissions sur 17 accordées.");
    expect(compteurPermissions(1, 17)).toBe("1 permission sur 17 accordée.");
  });

  it("place les rôles prédéfinis avant les rôles personnalisés triés par libellé", () => {
    const tries = trierRoles([
      role({ id: 5, libelle: "Scolarité" }),
      role({ id: 1, libelle: "Administrateur", predefini: true }),
      role({ id: 4, libelle: "Responsable de cycle" }),
      role({ id: 2, libelle: "Auditeur", predefini: true }),
    ]);
    expect(tries.map((r) => r.id)).toEqual([1, 2, 4, 5]);
  });
});
