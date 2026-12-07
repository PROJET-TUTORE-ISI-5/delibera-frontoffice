import { describe, expect, it } from "vitest";

import { schemaCycle, schemaNiveau, versDonneesNiveau, type ValeursNiveau } from "./schemas";

const niveau: ValeursNiveau = {
  code: " ING3 ",
  numero: "3",
  libelle: "Ing 3",
  diplomant: false,
  cycleId: "1",
  niveauSuivantId: "",
};

function erreurs(resultat: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return (resultat.error?.issues ?? []).map((i) => i.path.join("."));
}

describe("schemaCycle", () => {
  it("exige le code et le libellé", () => {
    expect(erreurs(schemaCycle.safeParse({ code: " ", libelle: "" }))).toEqual(["code", "libelle"]);
  });

  it("limite le code à 20 caractères et le libellé à 150, comme l'API", () => {
    const resultat = schemaCycle.safeParse({ code: "X".repeat(21), libelle: "L".repeat(151) });
    expect(erreurs(resultat)).toEqual(["code", "libelle"]);
    expect(schemaCycle.safeParse({ code: "X".repeat(20), libelle: "L".repeat(150) }).success).toBe(
      true,
    );
  });
});

describe("schemaNiveau", () => {
  it("refuse un numéro qui n'est pas entier et un cycle absent", () => {
    const resultat = schemaNiveau.safeParse({ ...niveau, numero: "3,5", cycleId: "" });
    expect(erreurs(resultat)).toEqual(["numero", "cycleId"]);
  });

  it("convertit le formulaire en corps de requête, sortie de parcours comprise", () => {
    expect(versDonneesNiveau(schemaNiveau.parse(niveau))).toEqual({
      code: "ING3",
      numero: 3,
      libelle: "Ing 3",
      diplomant: false,
      cycleId: 1,
      niveauSuivantId: null,
    });
    expect(
      versDonneesNiveau(schemaNiveau.parse({ ...niveau, niveauSuivantId: "14" })),
    ).toMatchObject({ niveauSuivantId: 14 });
  });
});
