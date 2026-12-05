import { describe, expect, it } from "vitest";

import { messageCodeIncorrect } from "./messages";

describe("messageCodeIncorrect", () => {
  it("annonce le nombre de tentatives restantes", () => {
    // Étant donné une API qui indique 3 essais / Quand on compose le message / Alors il les cite
    expect(messageCodeIncorrect(3)).toBe(
      "Code incorrect ou expiré. Il vous reste 3 tentatives avant le verrouillage du compte (15 min).",
    );
  });

  it("accorde au singulier la dernière tentative", () => {
    expect(messageCodeIncorrect(1)).toContain("1 tentative avant");
  });

  it.each([
    ["absent", undefined],
    ["négatif", -1],
    ["décimal", 1.5],
    ["texte", "3"],
  ])("reste neutre quand le nombre est %s", (_cas, valeur) => {
    expect(messageCodeIncorrect(valeur)).toBe("Code incorrect ou expiré.");
  });
});
