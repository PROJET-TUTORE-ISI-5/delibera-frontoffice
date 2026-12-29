import { beforeEach, describe, expect, it } from "vitest";

import { ouvrirSeanceFictive, reinitialiserDeliberationsFictives } from "./fictif";
import { simulationFictive } from "./fictif-simulation";

beforeEach(() => reinitialiserDeliberationsFictives());

describe("simulation fictive des seuils (décision 0047)", () => {
  it("attend la séance", () => {
    expect(() => simulationFictive(1)).toThrow(/pendant la séance/);
  });

  it("liste les conditions puis réévalue sans rien changer", () => {
    ouvrirSeanceFictive(1);
    const actuelle = simulationFictive(1);
    const condition = actuelle.regles[0]!.conditions[0]!;
    expect(actuelle.changements).toHaveLength(0);

    const simulee = simulationFictive(1, [
      { conditionId: condition.id, valeur: 1000, seuilLimite: null },
    ]);
    expect(simulee.apres.ADMIS).toBeUndefined();
    expect(simulee.changements.length).toBeGreaterThan(0);
    expect(simulee.changements.every((c) => c.apres === "AJOURNE")).toBe(true);
    // Rien n'est enregistré
    expect(simulationFictive(1).changements).toHaveLength(0);
  });

  it("refuse un seuil limite incohérent ou une condition inconnue", () => {
    ouvrirSeanceFictive(1);
    const id = simulationFictive(1).regles[0]!.conditions[0]!.id;
    expect(() => simulationFictive(1, [{ conditionId: id, valeur: 40, seuilLimite: 42 }])).toThrow(
      /seuil limite/,
    );
    expect(() =>
      simulationFictive(1, [{ conditionId: 99_999, valeur: 40, seuilLimite: null }]),
    ).toThrow(/figées/);
  });
});
