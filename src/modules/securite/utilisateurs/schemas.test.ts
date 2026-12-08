import { describe, expect, it } from "vitest";

import { depuisIso, versIso } from "./dates";
import { schemaCompte } from "./schemas";

const valide = {
  prenom: "Awa",
  nom: "Fictive",
  email: " A.Fictive@Exemple.test ",
  affectations: [
    {
      affectationId: "",
      roleId: "2",
      typePerimetre: "NIVEAU" as const,
      perimetreId: "13",
      debut: "2026-09-01",
      fin: "2027-08-31",
    },
  ],
};

function erreurs(valeurs: unknown): Record<string, string> {
  const resultat = schemaCompte.safeParse(valeurs);
  return resultat.success
    ? {}
    : Object.fromEntries(resultat.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("schemaCompte", () => {
  it("accepte un compte complet et normalise l'adresse", () => {
    const resultat = schemaCompte.safeParse(valide);
    expect(resultat.success).toBe(true);
    expect(resultat.data?.email).toBe("a.fictive@exemple.test");
  });

  it("exige le cycle ou le niveau quand le périmètre n'est pas l'école", () => {
    const [a] = valide.affectations;
    expect(erreurs({ ...valide, affectations: [{ ...a, perimetreId: "" }] })).toEqual({
      "affectations.0.perimetreId": "Choisissez le cycle ou le niveau.",
    });
  });

  it("refuse une fin antérieure au début", () => {
    const [a] = valide.affectations;
    expect(erreurs({ ...valide, affectations: [{ ...a, fin: "2026-01-01" }] })).toEqual({
      "affectations.0.fin": "La fin doit suivre le début.",
    });
  });

  it("accepte un compte sans rôle (membre de jury seulement)", () => {
    expect(schemaCompte.safeParse({ ...valide, affectations: [] }).success).toBe(true);
  });
});

describe("dates du formulaire", () => {
  it("passe d'une date saisie à la date ISO et retour", () => {
    // Étant donné le 1er septembre 2026 saisi / Quand on le convertit / Alors l'aller-retour est exact
    expect(versIso(new Date(2026, 8, 1))).toBe("2026-09-01");
    expect(versIso(depuisIso("2026-09-01"))).toBe("2026-09-01");
    expect(depuisIso("01/09/2026")).toBeUndefined();
  });
});
