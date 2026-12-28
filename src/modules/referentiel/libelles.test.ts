import { describe, expect, it } from "vitest";

import { texte } from "@/test/langue";

import {
  anneeModifiable,
  anneeParDefaut,
  classesAffichees,
  filieresCouvrant,
  filieresDuCycle,
  formaterJour,
  formaterPourcentage,
  identifiantParametre,
  libelleSuivant,
  maquettesParSemestre,
  niveauParDefaut,
  niveauxDuCycle,
  ongletParametre,
  optionsNiveauSuivant,
  parcoursDuCycle,
  SANS_SUIVANT,
  specialitesDes,
  TRANSITION_SUIVANTE,
} from "./libelles";
import type {
  AnneeVue,
  ClasseVue,
  FiliereVue,
  MaquetteVue,
  Niveau,
  SemestreVue,
  SpecialiteVue,
  StatutAnnee,
} from "./types";

// Données fictives : un cycle Licence dont le L3 (diplômant) mène au M1 du cycle Master.
function niveau(
  id: number,
  libelle: string,
  numero: number,
  cycle: "LIC" | "MAS",
  suivant: number | null,
  diplomant = false,
): Niveau {
  return {
    id,
    code: libelle.replace(" ", "").toUpperCase(),
    numero,
    libelle,
    diplomant,
    cycleId: cycle === "LIC" ? 1 : 2,
    cycleCode: cycle,
    cycleLibelle: cycle === "LIC" ? "Licence" : "Master",
    niveauSuivantId: suivant,
    niveauSuivantCode: null,
  };
}

const NIVEAUX: Niveau[] = [
  niveau(3, "L3", 3, "LIC", 4, true),
  niveau(1, "L1", 1, "LIC", 2),
  niveau(2, "L2", 2, "LIC", 3),
  niveau(4, "M1", 1, "MAS", 5),
  niveau(5, "M2", 2, "MAS", null, true),
];

describe("niveauxDuCycle", () => {
  it("garde les niveaux du cycle, par numéro", () => {
    expect(niveauxDuCycle(NIVEAUX, 1).map((n) => n.libelle)).toEqual(["L1", "L2", "L3"]);
  });
});

describe("parcoursDuCycle", () => {
  it("suit la chaîne des niveaux suivants et signale le niveau d'un autre cycle", () => {
    expect(parcoursDuCycle(NIVEAUX, 1)).toEqual([
      [
        { id: 1, libelle: "L1", diplomant: false },
        { id: 2, libelle: "L2", diplomant: false },
        { id: 3, libelle: "L3", diplomant: true },
        { id: 4, libelle: "M1", diplomant: false, autreCycle: "Master" },
      ],
    ]);
  });

  it("part du premier niveau du cycle quand un niveau d'un autre cycle le précède", () => {
    // M1 est précédé par L3 (Licence) : dans le cycle Master, le parcours part quand même de M1.
    expect(parcoursDuCycle(NIVEAUX, 2)[0]!.map((e) => e.libelle)).toEqual(["M1", "M2"]);
  });

  it("ne boucle pas sur des données incohérentes", () => {
    const boucle = [niveau(1, "L1", 1, "LIC", 2), niveau(2, "L2", 2, "LIC", 1)];
    expect(parcoursDuCycle(boucle, 1)).toEqual([
      [
        { id: 1, libelle: "L1", diplomant: false },
        { id: 2, libelle: "L2", diplomant: false },
      ],
    ]);
  });
});

describe("optionsNiveauSuivant", () => {
  it("propose « aucun », puis les niveaux de tous les cycles sauf le niveau édité", () => {
    const options = optionsNiveauSuivant(NIVEAUX, 3);
    expect(options[0]!.value).toBe(SANS_SUIVANT);
    expect(options.map((o) => o.value)).toContain("4");
    expect(options.map((o) => o.value)).not.toContain("3");
    expect(options.find((o) => o.value === "4")).toMatchObject({ description: "Master" });
  });
});

describe("libelleSuivant", () => {
  it("nomme le cycle d'un niveau suivant hors du cycle, et la fin de parcours", () => {
    expect(libelleSuivant(NIVEAUX[0]!, NIVEAUX)).toBe("M1 (Master)");
    expect(libelleSuivant(NIVEAUX[1]!, NIVEAUX)).toBe("L2");
    expect(texte(libelleSuivant(NIVEAUX[4]!, NIVEAUX))).toBe("Fin de parcours");
    expect(texte(libelleSuivant(NIVEAUX[4]!, NIVEAUX), "en")).toBe("End of path");
  });
});

// Lot B. Données fictives : cycle Ingénieur (Ing 1 à Ing 3), Tronc commun sur Ing 1 et Ing 2, ISI
// et SRT sur Ing 3, deux spécialités d'ISI.
const ING1 = { id: 11, code: "ING1", libelle: "Ing 1" };
const ING3 = { id: 13, code: "ING3", libelle: "Ing 3" };
const NIVEAUX_ING: Niveau[] = [ING3, ING1, { id: 12, code: "ING2", libelle: "Ing 2" }].map((n) => ({
  ...n,
  numero: Number(n.code.slice(-1)),
  diplomant: false,
  cycleId: 7,
  cycleCode: "ING",
  cycleLibelle: "Cycle Ingénieur",
  niveauSuivantId: null,
  niveauSuivantCode: null,
}));
const CYCLE_ING = { id: 7, code: "ING", libelle: "Cycle Ingénieur" };
const FILIERES: FiliereVue[] = [
  { id: 43, code: "SRT", libelle: "Réseaux", cycle: CYCLE_ING, niveaux: [ING3] },
  {
    id: 41,
    code: "TC",
    libelle: "Tronc commun",
    cycle: CYCLE_ING,
    niveaux: [ING1, { id: 12, code: "ING2", libelle: "Ing 2" }],
  },
  { id: 42, code: "ISI", libelle: "Informatique", cycle: CYCLE_ING, niveaux: [ING3] },
  {
    id: 44,
    code: "INFO",
    libelle: "Informatique (Licence)",
    cycle: { id: 1, code: "LIC", libelle: "Licence" },
    niveaux: [{ id: 21, code: "L1", libelle: "L1" }],
  },
];
const ISI = { id: 42, code: "ISI", libelle: "Informatique" };
const SPECIALITES: SpecialiteVue[] = [
  { id: 52, code: "ISI-SD", libelle: "Science des données", filiere: ISI },
  { id: 51, code: "ISI-GL", libelle: "Génie logiciel", filiere: ISI },
];

function annee(id: number, code: string, statut: StatutAnnee): AnneeVue {
  return { id, code, dateDebut: "2026-09-01", dateFin: "2027-07-31", statut };
}

describe("années académiques", () => {
  const annees = [
    annee(3, "2027-2028", "EN_PREPARATION"),
    annee(2, "2026-2027", "OUVERTE"),
    annee(1, "2025-2026", "CLOTUREE"),
  ];

  it("affiche l'année demandée, sinon l'année ouverte, sinon la plus récente", () => {
    expect(anneeParDefaut(annees, 1)?.code).toBe("2025-2026");
    expect(anneeParDefaut(annees, 99)?.code).toBe("2026-2027");
    expect(anneeParDefaut(annees.filter((a) => a.statut !== "OUVERTE"))?.code).toBe("2027-2028");
    expect(anneeParDefaut([])).toBeUndefined();
  });

  it("n'accepte de modifications qu'en préparation ou ouverte", () => {
    expect(anneeModifiable(annee(1, "a", "EN_PREPARATION"))).toBe(true);
    expect(anneeModifiable(annee(1, "a", "OUVERTE"))).toBe(true);
    expect(anneeModifiable(annee(1, "a", "CLOTUREE"))).toBe(false);
    expect(anneeModifiable(annee(1, "a", "ARCHIVEE"))).toBe(false);
    expect(anneeModifiable(undefined)).toBe(false);
  });

  it("demande une confirmation pour clôturer et archiver, pas pour ouvrir", () => {
    expect(TRANSITION_SUIVANTE.EN_PREPARATION).toMatchObject({
      transition: "ouverture",
      confirmation: false,
    });
    expect(TRANSITION_SUIVANTE.OUVERTE).toMatchObject({
      transition: "cloture",
      confirmation: true,
    });
    expect(TRANSITION_SUIVANTE.CLOTUREE).toMatchObject({
      transition: "archivage",
      confirmation: true,
    });
    expect(TRANSITION_SUIVANTE.ARCHIVEE).toBeNull();
  });

  it("affiche les dates de l'API sans décalage de fuseau", () => {
    expect(formaterJour("2026-09-01")).toBe("01/09/2026");
  });
});

describe("filières et spécialités", () => {
  it("garde les filières d'un cycle, par code", () => {
    expect(filieresDuCycle(FILIERES, 7).map((f) => f.code)).toEqual(["ISI", "SRT", "TC"]);
  });

  it("ne propose pour Ing 1 que les filières qui le couvrent : pas ISI", () => {
    expect(filieresCouvrant(FILIERES, ING1.id).map((f) => f.code)).toEqual(["TC"]);
    expect(filieresCouvrant(FILIERES, ING3.id).map((f) => f.code)).toEqual(["ISI", "SRT"]);
  });

  it("garde les spécialités des filières choisies, par code", () => {
    expect(specialitesDes(SPECIALITES, [42]).map((s) => s.code)).toEqual(["ISI-GL", "ISI-SD"]);
    expect(specialitesDes(SPECIALITES, [43])).toEqual([]);
  });
});

describe("classesAffichees", () => {
  function classe(id: number, libelle: string, niveau: typeof ING1): ClasseVue {
    const filiere = { id: 41, code: "TC", libelle: "Tronc commun" };
    return { id, libelle, anneeId: 2, anneeCode: "2026-2027", niveau, filiere, specialite: null };
  }
  const classes = [
    classe(1, "Ing 3 ISI", ING3),
    classe(2, "Ing 1 B", ING1),
    classe(3, "Ing 1 A", ING1),
  ];

  it("trie par niveau, puis par libellé", () => {
    expect(classesAffichees(classes, NIVEAUX_ING).map((c) => c.libelle)).toEqual([
      "Ing 1 A",
      "Ing 1 B",
      "Ing 3 ISI",
    ]);
  });

  it("filtre sur le niveau choisi", () => {
    expect(classesAffichees(classes, NIVEAUX_ING, ING3.id).map((c) => c.id)).toEqual([1]);
  });
});

describe("maquettesParSemestre", () => {
  const semestres: SemestreVue[] = [
    { id: 202, anneeId: 2, libelle: "Semestre 2", rang: 2 },
    { id: 201, anneeId: 2, libelle: "Semestre 1", rang: 1 },
  ];
  function maquette(id: number, semestre: SemestreVue, niveau: typeof ING1): MaquetteVue {
    return {
      id,
      ue: { id: 70 + id, code: `UE${id}`, libelle: `UE ${id}` },
      niveau,
      semestre: { ...semestre, anneeCode: "2026-2027" },
      obligatoire: true,
      credits: 6,
      filieres: [],
      specialites: [],
      enseignements: [],
    };
  }

  it("présente chaque semestre par rang, vides compris, avec les UE du niveau", () => {
    const groupes = maquettesParSemestre(
      semestres,
      [maquette(1, semestres[1]!, ING1), maquette(2, semestres[1]!, ING3)],
      ING1.id,
    );
    expect(groupes.map((g) => [g.semestre.libelle, g.maquettes.map((m) => m.id)])).toEqual([
      ["Semestre 1", [1]],
      ["Semestre 2", []],
    ]);
  });

  it("propose le niveau choisi, sinon celui de la première UE, sinon le premier niveau", () => {
    const maquettes = [maquette(1, semestres[1]!, ING3)];
    expect(niveauParDefaut(NIVEAUX_ING, maquettes, ING1.id)).toBe(ING1.id);
    expect(niveauParDefaut(NIVEAUX_ING, maquettes, 999)).toBe(ING3.id);
    expect(niveauParDefaut(NIVEAUX_ING, [])).toBe(ING1.id);
    expect(niveauParDefaut([], [])).toBeUndefined();
  });
});

describe("paramètres de l'adresse", () => {
  it("ouvre « Structure » pour un onglet inconnu", () => {
    expect(ongletParametre("maquettes")).toBe("maquettes");
    expect(ongletParametre("inconnu")).toBe("structure");
    expect(ongletParametre("")).toBe("structure");
  });

  it("ne garde que les identifiants entiers positifs", () => {
    expect(identifiantParametre("42")).toBe(42);
    expect(identifiantParametre("0")).toBeUndefined();
    expect(identifiantParametre("4a")).toBeUndefined();
    expect(identifiantParametre("")).toBeUndefined();
  });
});

describe("formaterPourcentage", () => {
  it("écrit les décimales à la française", () => {
    expect(formaterPourcentage(40)).toBe("40 %");
    expect(formaterPourcentage(33.33)).toBe("33,33 %");
    expect(formaterPourcentage(33.33, "en")).toBe("33.33%");
  });
});
