import { describe, expect, it } from "vitest";

import { traducteur } from "@/test/langue";

import {
  compteurPermissions as compteur,
  grouperPermissions as grouper,
  nomModule as module,
  permissionsProposees,
  repartirEnColonnes,
  resumeRole as resume,
  sousTitreRole as sousTitre,
  trierRoles,
} from "./libelles";
import type { PermissionResponse, RoleResponse } from "./types";

const t = traducteur();
const compteurPermissions = (accordees: number, total: number) => compteur(t, accordees, total);
const grouperPermissions = (liste: Parameters<typeof grouper>[1]) => grouper(t, liste);
const nomModule = (code: string) => module(t, code);
const resumeRole = (r: Parameters<typeof resume>[1]) => resume(t, r);
const sousTitreRole = (r: Parameters<typeof sousTitre>[1]) => sousTitre(t, r);

function permission(code: string, module: string): PermissionResponse {
  return { code, libelle: code.toLowerCase(), module };
}

/** Les 17 permissions proposées aux écoles, réparties comme dans l'API (V5). */
const API: PermissionResponse[] = [
  ...["ROLE_GERER", "UTILISATEUR_GERER"].map((c) => permission(c, "M1")),
  permission("REFERENTIEL_GERER", "M3"),
  ...["PARAM_GERER", "REGLE_GERER"].map((c) => permission(c, "M4")),
  ...["DONNEES_IMPORTER", "RATTRAPAGE_SAISIR"].map((c) => permission(c, "M5")),
  ...[
    "DELIB_VALIDER",
    "DOSSIER_CONSULTER",
    "DOSSIER_STATUER",
    "JURY_CONSTITUER",
    "PREDELIB_LANCER",
    "RECLAMATION_TRAITER",
    "REOUVERTURE_AUTORISER",
  ].map((c) => permission(c, "M7")),
  ...["PV_GENERER", "STATS_CONSULTER"].map((c) => permission(c, "M8")),
  permission("AUDIT_CONSULTER", "M9"),
];

function role(partiel: Partial<RoleResponse>): RoleResponse {
  return {
    id: 1,
    code: "R",
    libelle: "Rôle",
    predefini: false,
    permissions: [],
    ...partiel,
  };
}

describe("grouperPermissions", () => {
  it("regroupe par module dans l'ordre de l'API et écarte ECOLE_GERER", () => {
    // Étant donné une liste qui contient, par erreur, la permission de la plateforme
    const liste = [permission("ECOLE_GERER", "M2"), ...API];
    // Quand on la regroupe
    const groupes = grouperPermissions(liste);
    // Alors chaque module porte son nom, dans l'ordre reçu, sans ECOLE_GERER
    expect(groupes.map((g) => g.groupe)).toEqual([
      "Sécurité et accès",
      "Référentiel et maquettes",
      "Règles et paramètres",
      "Import",
      "Délibération et jury",
      "Documents et statistiques",
      "Audit",
    ]);
    expect(groupes.flatMap((g) => g.permissions)).toHaveLength(17);
    expect(groupes.flatMap((g) => g.permissions).some((p) => p.code === "ECOLE_GERER")).toBe(false);
  });

  it("garde le code d'un module que le client ne connaît pas", () => {
    expect(nomModule("M7")).toBe("Délibération et jury");
    expect(nomModule("M42")).toBe("M42");
  });
});

describe("repartirEnColonnes", () => {
  it("répartit les modules sur deux colonnes sans en couper un", () => {
    // Étant donné 17 permissions : la première colonne s'arrête avant de dépasser 9
    const [gauche, droite] = repartirEnColonnes(grouperPermissions(API));
    expect(gauche.map((g) => g.module)).toEqual(["M1", "M3", "M4", "M5"]);
    expect(droite.map((g) => g.module)).toEqual(["M7", "M8", "M9"]);
  });

  it("met toujours au moins un groupe dans la première colonne", () => {
    const [gauche, droite] = repartirEnColonnes(grouperPermissions(API.slice(7, 14)));
    expect(gauche).toHaveLength(1);
    expect(droite).toHaveLength(0);
  });
});

describe("permissionsProposees", () => {
  it("ne garde que les permissions proposées, sans doublon", () => {
    expect(
      permissionsProposees(["ROLE_GERER", "ROLE_GERER", "ECOLE_GERER", "INCONNUE"], API),
    ).toEqual(["ROLE_GERER"]);
  });
});

describe("libellés d'un rôle", () => {
  it("résume un rôle dans la liste par son nombre de permissions", () => {
    const sept = ["A", "B", "C", "D", "E", "F", "G"];
    expect(resumeRole(role({ predefini: true, permissions: sept }))).toBe(
      "Prédéfini · 7 permissions",
    );
    expect(resumeRole(role({ permissions: ["A"] }))).toBe("Personnalisé · 1 permission");
  });

  it("donne le code du rôle sous son titre", () => {
    expect(sousTitreRole(role({ code: "RESPONSABLE_CYCLE" }))).toBe("Code RESPONSABLE_CYCLE");
  });

  it("signale qu'un rôle prédéfini n'est pas modifiable", () => {
    expect(sousTitreRole(role({ code: "AUDITEUR", predefini: true }))).toBe(
      "Code AUDITEUR · livré avec la plateforme, non modifiable",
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
