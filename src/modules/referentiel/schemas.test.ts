import { describe, expect, it } from "vitest";

import {
  schemaAnnee,
  schemaClasse,
  schemaCycle,
  schemaFiliere,
  schemaMaquette,
  schemaNiveau,
  schemaSemestre,
  schemaTypeEvaluation,
  totalHorsRattrapage,
  versDonneesClasse,
  versDonneesMaquette,
  versDonneesNiveau,
  type ValeursMaquette,
  type ValeursNiveau,
} from "./schemas";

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

describe("schemaAnnee", () => {
  it("exige une date de fin après la date de début, signalée sous la date de fin", () => {
    const annee = { code: "2026-2027", dateDebut: "2026-09-01", dateFin: "2026-09-01" };
    expect(erreurs(schemaAnnee.safeParse(annee))).toEqual(["dateFin"]);
    expect(schemaAnnee.safeParse({ ...annee, dateFin: "2027-07-31" }).success).toBe(true);
  });

  it("refuse une date absente ou mal formée", () => {
    const resultat = schemaAnnee.safeParse({ code: "A", dateDebut: "", dateFin: "31/07/2027" });
    expect(erreurs(resultat)).toEqual(["dateDebut", "dateFin"]);
  });
});

describe("schemaSemestre", () => {
  it("exige un rang entier à partir de 1", () => {
    expect(erreurs(schemaSemestre.safeParse({ libelle: "Semestre 1", rang: "0" }))).toEqual([
      "rang",
    ]);
    expect(erreurs(schemaSemestre.safeParse({ libelle: "Semestre 1", rang: "1,5" }))).toEqual([
      "rang",
    ]);
  });
});

describe("schemaFiliere", () => {
  it("exige au moins un niveau couvert", () => {
    const resultat = schemaFiliere.safeParse({
      code: "ISI",
      libelle: "Informatique",
      cycleId: "7",
      niveauIds: [],
    });
    expect(erreurs(resultat)).toEqual(["niveauIds"]);
  });
});

describe("schemaClasse", () => {
  it("envoie null pour une classe sans spécialité", () => {
    const classe = schemaClasse.parse({
      anneeId: "2",
      libelle: "Ing 1 A",
      niveauId: "11",
      filiereId: "41",
      specialiteId: "",
    });
    expect(versDonneesClasse(classe)).toEqual({
      anneeId: 2,
      libelle: "Ing 1 A",
      niveauId: 11,
      filiereId: 41,
      specialiteId: null,
    });
  });
});

describe("types d'évaluation", () => {
  const type = { nature: "CC" as const, libelle: "Devoir", pourcentage: "33,33" };

  it("accepte un pourcentage décimal à la française, entre 0 exclu et 100", () => {
    expect(schemaTypeEvaluation.safeParse(type).success).toBe(true);
    expect(schemaTypeEvaluation.safeParse({ ...type, pourcentage: "100" }).success).toBe(true);
    for (const pourcentage of ["0", "100,5", "abc", "33,333"]) {
      expect(erreurs(schemaTypeEvaluation.safeParse({ ...type, pourcentage }))).toEqual([
        "pourcentage",
      ]);
    }
  });

  it("additionne les pourcentages hors rattrapage, sans compter les saisies illisibles", () => {
    expect(
      totalHorsRattrapage([
        { nature: "CC", libelle: "", pourcentage: "33,33" },
        { nature: "SN", libelle: "", pourcentage: "66.67" },
        { nature: "RAT", libelle: "", pourcentage: "100" },
        { nature: "TP", libelle: "", pourcentage: "?" },
      ]),
    ).toBe(100);
  });
});

describe("schemaMaquette", () => {
  const maquette: ValeursMaquette = {
    ueId: "71",
    niveauId: "11",
    semestreId: "201",
    obligatoire: true,
    filiereIds: ["41"],
    specialiteIds: [],
    enseignements: [
      {
        ecId: "81",
        credits: "3",
        typesEvaluation: [
          { nature: "CC", libelle: "Contrôle continu", pourcentage: "40" },
          { nature: "SN", libelle: "Examen", pourcentage: "59,5" },
        ],
      },
    ],
  };

  it("exige une filière et un enseignement, sans juger les pourcentages (l'API le fait)", () => {
    const resultat = schemaMaquette.safeParse({ ...maquette, filiereIds: [], enseignements: [] });
    expect(erreurs(resultat)).toEqual(["filiereIds", "enseignements"]);
    // 40 + 59,5 ne font pas 100 : signalé à l'écran, refusé par l'API, accepté ici.
    expect(schemaMaquette.safeParse(maquette).success).toBe(true);
  });

  it("convertit le formulaire en corps de requête, sans crédits d'UE", () => {
    expect(versDonneesMaquette(schemaMaquette.parse(maquette))).toEqual({
      ueId: 71,
      niveauId: 11,
      semestreId: 201,
      obligatoire: true,
      filiereIds: [41],
      specialiteIds: [],
      enseignements: [
        {
          ecId: 81,
          credits: 3,
          typesEvaluation: [
            { nature: "CC", libelle: "Contrôle continu", pourcentage: 40 },
            { nature: "SN", libelle: "Examen", pourcentage: 59.5 },
          ],
        },
      ],
    });
  });
});
