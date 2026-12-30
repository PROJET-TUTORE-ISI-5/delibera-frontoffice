import { describe, expect, it } from "vitest";

import { rechercherFictif } from "./fictif";
import { contient, normaliser } from "./texte";

describe("texte de la recherche", () => {
  it("ignore les accents et la casse", () => {
    expect(normaliser("  Délibérations ")).toBe("deliberations");
    expect(contient("chloe", "ETU-0003", "Chloé")).toBe(true);
    expect(contient("zoe", null, undefined, "Chloé")).toBe(false);
  });

  it("ne cherche rien en deçà de deux caractères, en fictif comme dans l'API", () => {
    expect(rechercherFictif(" b ").etudiants).toEqual([]);
    expect(rechercherFictif("ETU").etudiants.length).toBeLessThanOrEqual(5);
  });
});
