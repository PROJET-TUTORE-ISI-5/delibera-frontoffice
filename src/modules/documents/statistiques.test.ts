import { describe, expect, it } from "vitest";

import { lireFiltres, lireVue, parAnnee, parFiliere, taux, versRecherche } from "./statistiques";
import type { LigneStatistiques } from "./types";

function ligne(partiel: Partial<LigneStatistiques>): LigneStatistiques {
  return {
    deliberationId: 1,
    annee: "2025-2026",
    niveau: "ING1",
    filiere: null,
    provisoire: false,
    effectif: 0,
    deliberes: 0,
    admis: 0,
    tauxAdmission: null,
    repartition: {},
    decisionsJury: 0,
    ...partiel,
  };
}

describe("statistiques", () => {
  it("calcule le taux comme l'API : à une décimale, nul sans délibéré", () => {
    expect(taux(29, 40)).toBe(72.5);
    expect(taux(2, 3)).toBe(66.7);
    expect(taux(1, 3)).toBe(33.3);
    expect(taux(0, 0)).toBeNull();
  });

  it("lit les filtres de l'URL et ignore les valeurs invalides", () => {
    expect(lireFiltres({ anneeId: "2", niveauId: "abc", filiereId: ["41", "9"] })).toEqual({
      anneeId: 2,
      filiereId: 41,
    });
    expect(lireFiltres({ anneeId: "-1" })).toEqual({});
    expect(versRecherche({ anneeId: 2, filiereId: 41 })).toBe("?anneeId=2&filiereId=41");
    expect(versRecherche({})).toBe("");
  });

  it("regroupe par année en additionnant admis et délibérés", () => {
    const annees = parAnnee([
      ligne({ annee: "2026-2027", deliberes: 10, admis: 5, provisoire: true }),
      ligne({ annee: "2025-2026", niveau: "ING1", deliberes: 40, admis: 30 }),
      ligne({ annee: "2025-2026", niveau: "ING2", deliberes: 10, admis: 10 }),
    ]);
    expect(annees.map((a) => [a.annee, a.deliberes, a.tauxAdmission, a.provisoire])).toEqual([
      ["2025-2026", 50, 80, false],
      ["2026-2027", 10, 50, true],
    ]);
  });

  it("regroupe par filière, sans filière en dernier", () => {
    const filieres = parFiliere([
      ligne({ filiere: null, deliberes: 2, admis: 1 }),
      ligne({ filiere: "TC", niveau: "ING1", deliberes: 10, admis: 8 }),
      ligne({ filiere: "TC", niveau: "ING2", deliberes: 10, admis: 9 }),
      ligne({ filiere: "ISI", niveau: "ING3", deliberes: 4, admis: 4 }),
    ]);
    expect(filieres.map((f) => [f.filiere, f.niveaux, f.deliberes, f.tauxAdmission])).toEqual([
      ["ISI", ["ING3"], 4, 100],
      ["TC", ["ING1", "ING2"], 20, 85],
      [null, ["ING1"], 2, 50],
    ]);
  });
});

describe("onglet dans l'URL", () => {
  it("lit l'onglet, la vue d'ensemble par défaut", () => {
    expect(lireVue({ vue: "jury" })).toBe("jury");
    expect(lireVue({ vue: ["rattrapage"] })).toBe("rattrapage");
    expect(lireVue({ vue: "autre" })).toBe("ensemble");
    expect(lireVue({})).toBe("ensemble");
  });

  it("écrit l'onglet après les filtres, sauf la vue d'ensemble", () => {
    expect(versRecherche({ anneeId: 2 }, "rattrapage")).toBe("?anneeId=2&vue=rattrapage");
    expect(versRecherche({}, "jury")).toBe("?vue=jury");
    expect(versRecherche({ anneeId: 2 }, "ensemble")).toBe("?anneeId=2");
  });
});
