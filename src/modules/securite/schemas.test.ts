import { describe, expect, it } from "vitest";

import { evaluerMotDePasse, schemaNouveauMotDePasse } from "./schemas";

describe("evaluerMotDePasse", () => {
  it("ne juge pas un champ vide", () => {
    // Étant donné un champ vide / Quand on l'évalue / Alors la jauge reste neutre
    expect(evaluerMotDePasse("").niveau).toBe("vide");
  });

  it.each([
    ["court, sans majuscule ni chiffre", "abc", "faible"],
    ["long, sans majuscule ni chiffre", "abcdefghijk", "faible"],
    ["long avec majuscule, sans chiffre", "Abcdefghijk", "moyen"],
    ["tous les critères", "Abcdefghij7", "robuste"],
    ["lettres accentuées", "Éléphant-rose9", "robuste"],
  ])("classe un mot de passe %s", (_cas, motDePasse, niveau) => {
    expect(evaluerMotDePasse(motDePasse).niveau).toBe(niveau);
  });

  it("détaille chaque critère pour la liste sous le champ", () => {
    expect(evaluerMotDePasse("abcdefghij1").criteres).toEqual({
      longueur: true,
      casse: false,
      chiffre: true,
    });
  });
});

describe("schemaNouveauMotDePasse", () => {
  it("accepte un mot de passe robuste confirmé", () => {
    const resultat = schemaNouveauMotDePasse.safeParse({
      motDePasse: "Abcdefghij7",
      confirmation: "Abcdefghij7",
    });
    expect(resultat.success).toBe(true);
  });

  it("signale une confirmation différente sur le champ de confirmation", () => {
    const resultat = schemaNouveauMotDePasse.safeParse({
      motDePasse: "Abcdefghij7",
      confirmation: "Abcdefghij8",
    });
    expect(resultat.success).toBe(false);
    expect(resultat.error?.issues[0]?.path).toEqual(["confirmation"]);
  });

  it("refuse un mot de passe sans chiffre", () => {
    const resultat = schemaNouveauMotDePasse.safeParse({
      motDePasse: "Abcdefghijk",
      confirmation: "Abcdefghijk",
    });
    expect(resultat.success).toBe(false);
  });
});
