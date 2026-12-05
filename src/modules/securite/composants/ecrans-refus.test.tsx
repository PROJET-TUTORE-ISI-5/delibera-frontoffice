import { describe, expect, it } from "vitest";

import { dureeRestante } from "./ecrans-refus";

describe("dureeRestante", () => {
  it("affiche les minutes et les secondes sur deux chiffres", () => {
    expect(dureeRestante((14 * 60 + 5) * 1000)).toBe("14 min 05 s");
  });

  it("n'affiche que les secondes sous une minute, arrondies au-dessus", () => {
    expect(dureeRestante(8_200)).toBe("9 s");
  });

  it("ne descend jamais sous zéro", () => {
    expect(dureeRestante(-5_000)).toBe("0 s");
  });
});
