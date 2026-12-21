import { beforeEach, describe, expect, it } from "vitest";

import {
  deliberationFictive,
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "./fictif";
import {
  constituerJuryFictif,
  publierFictif,
  syntheseFictive,
  validerFictif,
} from "./fictif-cloture";
import { confirmerEnLotFictif, statuerFictif } from "./fictif-dossier";

beforeEach(() => reinitialiserDeliberationsFictives());

function statuerTout(id: number) {
  for (const s of situationsFictives(id).filter((x) => x.etatPropose === "A_DELIBERER")) {
    statuerFictif(s.propositionId, {
      etat: "AJOURNE",
      motif: "Exemple",
      maquetteUeIds: [],
      verrou: s.verrou,
    });
  }
}

describe("jury fictif", () => {
  it("remplace la composition et garde la date des personnes déjà désignées", () => {
    const avant = deliberationFictive(1).jury.find((m) => m.utilisateurId === 0)!;
    const d = constituerJuryFictif(1, 0, [4, 6]);
    expect(d.jury.map((m) => [m.utilisateurId, m.qualite])).toEqual([
      [0, "PRESIDENT"],
      [4, "MEMBRE"],
      [6, "MEMBRE"],
    ]);
    expect(d.jury[0]!.dateDesignation).toBe(avant.dateDesignation);
  });

  it("refuse un compte inactif, un doublon ou l'absence de membre", () => {
    expect(() => constituerJuryFictif(1, 0, [5])).toThrow(/actifs/);
    expect(() => constituerJuryFictif(1, 0, [0])).toThrow(/une fois/);
    expect(() => constituerJuryFictif(1, 0, [])).toThrow(/membre/);
  });
});

describe("clôture fictive", () => {
  it("refuse la validation tant qu'un dossier à délibérer attend", () => {
    ouvrirSeanceFictive(1);
    expect(syntheseFictive(1).validable).toBe(false);
    expect(() => validerFictif(1)).toThrow(/sans décision/);
  });

  it("valide, fige le jury, puis publie une seule fois", () => {
    ouvrirSeanceFictive(1);
    statuerTout(1);
    const synthese = syntheseFictive(1);
    expect(synthese.validable).toBe(true);
    expect(synthese.decisionsJury).toBe(8);

    validerFictif(1);
    expect(deliberationFictive(1).statut).toBe("CLOTUREE");
    expect(() => constituerJuryFictif(1, 0, [4])).toThrow(/figé/);
    expect(() => confirmerEnLotFictif(1, [1], "M")).toThrow(/séance/);

    expect(publierFictif(1).datePublication).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(() => publierFictif(1)).toThrow(/non publiée/);
  });

  it("ne valide pas avant l'ouverture de la séance", () => {
    expect(() => validerFictif(1)).toThrow(/séance/);
  });
});
