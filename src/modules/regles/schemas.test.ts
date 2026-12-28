import { describe, expect, it } from "vitest";

import { texte } from "@/test/langue";

import {
  nouvelleCondition,
  schemaCondition,
  schemaParametres,
  schemaRegle,
  seuilLimiteValide,
  versParametresRequete,
  versRegleRequete,
  type ValeursCondition,
  type ValeursParametres,
  type ValeursRegle,
} from "./schemas";

const CREDITS: ValeursCondition = {
  ...nouvelleCondition(),
  variable: "CREDITS_ANNUELS",
  operateur: "SUP_EGAL",
  valeur: "45",
  derogeable: true,
  seuilLimite: "42",
};

const REGLE: ValeursRegle = {
  code: "ing-n1-n2",
  libelle: "Passage d’Ing 1 en Ing 2",
  niveauId: "11",
  filiereId: "",
  specialiteId: "",
  dateEffet: "2026-09-01",
  combinaison: "ET",
  conditions: [CREDITS],
};

function messages(valeurs: ValeursCondition): Record<string, string> {
  const lecture = schemaCondition.safeParse(valeurs);
  return lecture.success
    ? {}
    : Object.fromEntries(lecture.error.issues.map((i) => [i.path.join("."), texte(i.message)]));
}

describe("nouvelleCondition", () => {
  it("ne propose aucune valeur d'office (BNF02)", () => {
    const vide = nouvelleCondition();
    expect(vide).toMatchObject({ variable: "", operateur: "", valeur: "", seuilLimite: "" });
    expect(vide.derogeable).toBe(false);
  });
});

describe("schemaCondition", () => {
  it("accepte une condition complète, seuil limite sous la valeur", () => {
    expect(messages(CREDITS)).toEqual({});
  });

  it("refuse un seuil limite qui atteint la valeur (≥ 45, seuil 45 ou 46)", () => {
    expect(messages({ ...CREDITS, seuilLimite: "45" })).toHaveProperty("seuilLimite");
    expect(messages({ ...CREDITS, seuilLimite: "46" }).seuilLimite).toMatch(/inférieur/);
  });

  it("demande un seuil au-dessus de la valeur pour ≤ et <", () => {
    expect(messages({ ...CREDITS, operateur: "INF_EGAL", seuilLimite: "48" })).toEqual({});
    expect(messages({ ...CREDITS, operateur: "INF", seuilLimite: "40" }).seuilLimite).toMatch(
      /supérieur/,
    );
  });

  it("refuse un seuil limite sur une condition non dérogeable", () => {
    expect(messages({ ...CREDITS, derogeable: false })).toHaveProperty("seuilLimite");
  });

  it("accepte une condition dérogeable sans seuil limite (aucune marge, T02)", () => {
    expect(messages({ ...CREDITS, seuilLimite: "" })).toEqual({});
  });

  it("exige un niveau pour DETTE_NIVEAU et une UE pour UE_VALIDEE", () => {
    const dette = {
      ...nouvelleCondition(),
      variable: "DETTE_NIVEAU",
      operateur: "EGAL",
      valeur: "0",
    } as const;
    expect(messages(dette)).toHaveProperty("niveauId");
    expect(messages({ ...dette, niveauId: "11" })).toEqual({});
    const ue = {
      ...nouvelleCondition(),
      variable: "UE_VALIDEE",
      operateur: "EGAL",
      valeur: "1",
    } as const;
    expect(messages(ue)).toHaveProperty("ueId");
  });

  it("signale variable, opérateur et valeur manquants", () => {
    expect(Object.keys(messages(nouvelleCondition())).sort()).toEqual([
      "operateur",
      "valeur",
      "variable",
    ]);
  });
});

describe("seuilLimiteValide", () => {
  it("accepte un seuil limite différent pour =, le refuse pour ≠ (décision 0043)", () => {
    expect(seuilLimiteValide("EGAL", 120, 115)).toBe(true);
    expect(seuilLimiteValide("EGAL", 120, 120)).toBe(false);
    expect(seuilLimiteValide("DIFFERENT", 0, 1)).toBe(false);
    expect(seuilLimiteValide("SUP", 45, 45)).toBe(false);
  });

  it("explique le refus d'un seuil limite sur ≠", () => {
    const res = schemaCondition.safeParse({ ...CREDITS, operateur: "DIFFERENT" });
    expect(res.success).toBe(false);
    expect(res.error?.issues.map((i) => texte(i.message))).toContain(
      "Une condition « ≠ » n’a pas de marge, donc pas de seuil limite.",
    );
  });
});

describe("versRegleRequete", () => {
  it("convertit la saisie : code en majuscules, nombres, ordre, cible selon la variable", () => {
    const regle = schemaRegle.parse({
      ...REGLE,
      conditions: [
        { ...CREDITS, valeur: "45,5", seuilLimite: "42", niveauId: "12" },
        {
          ...nouvelleCondition(),
          variable: "DETTE_NIVEAU",
          operateur: "EGAL",
          valeur: "0",
          niveauId: "11",
        },
      ],
    });
    expect(versRegleRequete(regle)).toEqual({
      code: "ING-N1-N2",
      libelle: "Passage d’Ing 1 en Ing 2",
      niveauId: 11,
      filiereId: null,
      specialiteId: null,
      dateEffet: "2026-09-01",
      combinaison: "ET",
      conditions: [
        {
          ordre: 1,
          variable: "CREDITS_ANNUELS",
          operateur: "SUP_EGAL",
          valeur: 45.5,
          derogeable: true,
          seuilLimite: 42,
          // Un niveau resté dans le formulaire ne part pas pour une autre variable.
          niveauId: null,
          ueId: null,
        },
        {
          ordre: 2,
          variable: "DETTE_NIVEAU",
          operateur: "EGAL",
          valeur: 0,
          derogeable: false,
          seuilLimite: null,
          niveauId: 11,
          ueId: null,
        },
      ],
    });
  });

  it("refuse une règle sans condition", () => {
    expect(schemaRegle.safeParse({ ...REGLE, conditions: [] }).success).toBe(false);
  });
});

const JEU: ValeursParametres = {
  anneeId: "2",
  portee: "CYCLE",
  cycleId: "1",
  niveauId: "",
  creditsAnnee: "60",
  noteValidation: "10",
  noteEliminatoire: "7",
  capitalisationEC: true,
  modeRattrapage: "REMPLACE_SN",
  modeMoyenne: "PONDEREE_PAR_CREDITS",
  combinaisonCC: "MOYENNE",
  traitementAbsence: "ZERO",
  delaiReclamationJours: "7",
  historiqueAnnees: "3",
  presumerCreditsAnterieurs: false,
  presumerTroncCommun: false,
};

describe("schemaParametres", () => {
  it("refuse une note éliminatoire égale ou supérieure à la note de validation", () => {
    const lecture = schemaParametres.safeParse({ ...JEU, noteEliminatoire: "10" });
    expect(lecture.success).toBe(false);
    expect(lecture.error?.issues[0]?.path).toEqual(["noteEliminatoire"]);
  });

  it("refuse une note au-delà de 20 et un mode non choisi", () => {
    const lecture = schemaParametres.safeParse({ ...JEU, noteValidation: "21", modeMoyenne: "" });
    const chemins = lecture.error?.issues.map((i) => i.path.join("."));
    expect(chemins).toEqual(expect.arrayContaining(["noteValidation", "modeMoyenne"]));
  });

  it("exige le cycle d'une portée « cycle »", () => {
    const lecture = schemaParametres.safeParse({ ...JEU, cycleId: "" });
    expect(lecture.error?.issues[0]?.path).toEqual(["cycleId"]);
  });

  it("n'envoie que la cible de la portée choisie", () => {
    const requete = versParametresRequete(
      schemaParametres.parse({ ...JEU, niveauId: "13", noteValidation: "9,5" }),
    );
    expect(requete).toMatchObject({
      portee: "CYCLE",
      cycleId: 1,
      niveauId: null,
      noteValidation: 9.5,
    });
  });
});
