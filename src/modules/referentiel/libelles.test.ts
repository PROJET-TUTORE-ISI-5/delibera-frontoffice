import { describe, expect, it } from "vitest";

import {
  libelleSuivant,
  niveauxDuCycle,
  optionsNiveauSuivant,
  parcoursDuCycle,
  SANS_SUIVANT,
} from "./libelles";
import type { Niveau } from "./types";

// Données fictives : un cycle Licence dont le L3 (diplômant) mène au M1 du cycle Master.
function niveau(
  id: number,
  libelle: string,
  numero: number,
  cycle: "LIC" | "MAS",
  suivant: number | null,
  diplomant = false,
): Niveau {
  return {
    id,
    code: libelle.replace(" ", "").toUpperCase(),
    numero,
    libelle,
    diplomant,
    cycleId: cycle === "LIC" ? 1 : 2,
    cycleCode: cycle,
    cycleLibelle: cycle === "LIC" ? "Licence" : "Master",
    niveauSuivantId: suivant,
    niveauSuivantCode: null,
  };
}

const NIVEAUX: Niveau[] = [
  niveau(3, "L3", 3, "LIC", 4, true),
  niveau(1, "L1", 1, "LIC", 2),
  niveau(2, "L2", 2, "LIC", 3),
  niveau(4, "M1", 1, "MAS", 5),
  niveau(5, "M2", 2, "MAS", null, true),
];

describe("niveauxDuCycle", () => {
  it("garde les niveaux du cycle, par numéro", () => {
    expect(niveauxDuCycle(NIVEAUX, 1).map((n) => n.libelle)).toEqual(["L1", "L2", "L3"]);
  });
});

describe("parcoursDuCycle", () => {
  it("suit la chaîne des niveaux suivants et signale le niveau d'un autre cycle", () => {
    expect(parcoursDuCycle(NIVEAUX, 1)).toEqual([
      [
        { id: 1, libelle: "L1", diplomant: false },
        { id: 2, libelle: "L2", diplomant: false },
        { id: 3, libelle: "L3", diplomant: true },
        { id: 4, libelle: "M1", diplomant: false, autreCycle: "Master" },
      ],
    ]);
  });

  it("part du premier niveau du cycle quand un niveau d'un autre cycle le précède", () => {
    // M1 est précédé par L3 (Licence) : dans le cycle Master, le parcours part quand même de M1.
    expect(parcoursDuCycle(NIVEAUX, 2)[0]!.map((e) => e.libelle)).toEqual(["M1", "M2"]);
  });

  it("ne boucle pas sur des données incohérentes", () => {
    const boucle = [niveau(1, "L1", 1, "LIC", 2), niveau(2, "L2", 2, "LIC", 1)];
    expect(parcoursDuCycle(boucle, 1)).toEqual([
      [
        { id: 1, libelle: "L1", diplomant: false },
        { id: 2, libelle: "L2", diplomant: false },
      ],
    ]);
  });
});

describe("optionsNiveauSuivant", () => {
  it("propose « aucun », puis les niveaux de tous les cycles sauf le niveau édité", () => {
    const options = optionsNiveauSuivant(NIVEAUX, 3);
    expect(options[0]!.value).toBe(SANS_SUIVANT);
    expect(options.map((o) => o.value)).toContain("4");
    expect(options.map((o) => o.value)).not.toContain("3");
    expect(options.find((o) => o.value === "4")).toMatchObject({ description: "Master" });
  });
});

describe("libelleSuivant", () => {
  it("nomme le cycle d'un niveau suivant hors du cycle, et la fin de parcours", () => {
    expect(libelleSuivant(NIVEAUX[0]!, NIVEAUX)).toBe("M1 (Master)");
    expect(libelleSuivant(NIVEAUX[1]!, NIVEAUX)).toBe("L2");
    expect(libelleSuivant(NIVEAUX[4]!, NIVEAUX)).toBe("Fin de parcours");
  });
});
