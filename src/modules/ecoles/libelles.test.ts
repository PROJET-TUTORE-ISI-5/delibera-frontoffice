import { describe, expect, it } from "vitest";

import { compterParStatut, detailComptes, filtrerEcoles, fuseauxHoraires } from "./libelles";
import type { Ecole } from "./types";

function ecole(id: number, code: string, nom: string, statut: Ecole["statut"]): Ecole {
  return {
    id,
    code,
    nom,
    sigle: code,
    statut,
    dateAdhesion: "2026-09-01",
    fuseauHoraire: "Africa/Douala",
    doubleAuthentification: false,
  };
}

const ECOLES = [
  ecole(1, "ECO", "École d’exemple", "ACTIVE"),
  ecole(2, "ISF", "Institut supérieur fictif", "ACTIVE"),
  ecole(3, "EDT", "École de test", "SUSPENDUE"),
];

describe("filtrerEcoles", () => {
  it("filtre par statut", () => {
    expect(filtrerEcoles(ECOLES, "SUSPENDUE", "").map((e) => e.code)).toEqual(["EDT"]);
    expect(filtrerEcoles(ECOLES, "TOUTES", "")).toHaveLength(3);
  });

  it("cherche dans le code, le sigle et le nom, sans casse ni accents", () => {
    expect(filtrerEcoles(ECOLES, "TOUTES", "ecole").map((e) => e.code)).toEqual(["ECO", "EDT"]);
    expect(filtrerEcoles(ECOLES, "ACTIVE", "isf").map((e) => e.code)).toEqual(["ISF"]);
  });
});

describe("compterParStatut", () => {
  it("compte les écoles de chaque filtre", () => {
    expect(compterParStatut(ECOLES)).toEqual({ TOUTES: 3, ACTIVE: 2, SUSPENDUE: 1 });
  });
});

describe("detailComptes", () => {
  it("détaille les comptes par état, avec les accords", () => {
    expect(detailComptes({ actifs: 42, enAttenteActivation: 3, desactives: 1, total: 46 })).toBe(
      "42 actifs, 3 en attente d’activation, 1 désactivé",
    );
  });
});

describe("fuseauxHoraires", () => {
  it("propose Africa/Douala en premier, sans doublon", () => {
    const fuseaux = fuseauxHoraires();
    expect(fuseaux[0]).toBe("Africa/Douala");
    expect(fuseaux.filter((f) => f === "Africa/Douala")).toHaveLength(1);
  });
});
