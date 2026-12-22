import { beforeEach, describe, expect, it } from "vitest";

import {
  creerDeliberationFictive,
  deliberationFictive,
  lancerPreDeliberationFictive,
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "./fictif";

beforeEach(() => reinitialiserDeliberationsFictives());

describe("API fictive de M7", () => {
  it("suit le cycle création → pré-délibération → séance", () => {
    const d = creerDeliberationFictive(2, 13);
    expect(d.statut).toBe("EN_PREPARATION");
    expect(situationsFictives(d.id)).toHaveLength(0);

    const rapport = lancerPreDeliberationFictive(d.id);
    expect(rapport.figee).toBe(true);
    expect(rapport.situations).toBe(48);
    expect(deliberationFictive(d.id).statut).toBe("PRE_DELIBEREE");

    expect(ouvrirSeanceFictive(d.id).statut).toBe("EN_SEANCE");
    expect(() => lancerPreDeliberationFictive(d.id)).toThrow(/ne se relance plus/);
  });

  it("refuse une seconde délibération pour la même année et le même niveau", () => {
    expect(() => creerDeliberationFictive(2, 11)).toThrow(/existe déjà/);
  });

  it("refuse une année qui n'est pas ouverte", () => {
    expect(() => creerDeliberationFictive(1, 12)).toThrow(/n'est pas ouverte/);
  });

  it("relance en nouvelle version, sans refiger", () => {
    const rapport = lancerPreDeliberationFictive(1);
    expect(rapport.figee).toBe(false);
    expect(situationsFictives(1)[0]?.version).toBe(2);
  });

  it("place un dossier à 42 crédits « à délibérer » (T03)", () => {
    const s = situationsFictives(1).find((x) => x.creditsAnnuels === 42);
    expect(s?.etatPropose).toBe("A_DELIBERER");
  });
});
