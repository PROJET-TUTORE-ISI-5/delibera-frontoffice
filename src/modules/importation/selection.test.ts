import { describe, expect, it } from "vitest";

import { correspondanceModifiee, estExpire, lireNumeros, synthese } from "./selection";

describe("lireNumeros", () => {
  it("lit les numéros et les plages, sans doublon et dans l'ordre", () => {
    expect(lireNumeros("45, 12 ; 30-32 12", 100)).toEqual({
      numeros: [12, 30, 31, 32, 45],
      refuses: [],
    });
  });

  it("refuse l'en-tête, les lignes hors du fichier, le texte et les plages inversées", () => {
    expect(lireNumeros("1, 101, abc, 9-3", 100).refuses).toEqual(["1", "101", "abc", "9-3"]);
  });
});

describe("synthese", () => {
  const apercu = {
    nbLignes: 10,
    anomalies: [
      { ligne: 3, colonne: "note", code: "NOMBRE_INVALIDE", message: "…" },
      { ligne: 3, colonne: "statut", code: "STATUT_NOTE_INCONNU", message: "…" },
      { ligne: 7, colonne: null, code: "DOUBLON_FICHIER", message: "…" },
    ],
  };

  it("compte une ligne en anomalie une seule fois", () => {
    expect(synthese(apercu, [])).toEqual({ lues: 10, enAnomalie: 2, exclues: 0, aImporter: 8 });
  });

  it("n'ajoute pas aux exclues une ligne déjà en anomalie", () => {
    expect(synthese(apercu, [3, 4, 5])).toEqual({
      lues: 10,
      enAnomalie: 2,
      exclues: 2,
      aImporter: 6,
    });
  });
});

describe("correspondanceModifiee", () => {
  it("compare colonne par colonne", () => {
    const proposee = { matricule: "Matricule", note: "Note" };
    expect(correspondanceModifiee(proposee, { ...proposee })).toBe(false);
    expect(correspondanceModifiee(proposee, { ...proposee, note: "Note /20" })).toBe(true);
    expect(correspondanceModifiee(proposee, { matricule: "Matricule" })).toBe(true);
  });
});

describe("estExpire", () => {
  it("lit la date de l'API comme une heure UTC", () => {
    const maintenant = new Date("2026-12-21T10:00:00Z");
    expect(estExpire("2026-12-21T09:59:59", maintenant)).toBe(true);
    expect(estExpire("2026-12-21T10:00:01", maintenant)).toBe(false);
  });
});
