import { describe, expect, it } from "vitest";

import { texte } from "@/test/langue";

import { alertes, dansVue, estCasCritique, estNonStatue } from "./dossiers";
import type { SituationVue } from "./types";

function situation(partiel: Partial<SituationVue>): SituationVue {
  return {
    id: 1,
    propositionId: 1,
    inscriptionAnnuelleId: 1,
    matricule: "ETU-0001",
    nom: "FICTIF",
    prenom: "Étudiant",
    filiere: null,
    version: 1,
    creditsAnnuels: 43,
    creditsCumules: 43,
    creditsReputes: 0,
    detteTotale: 0,
    moyenne: null,
    incomplete: false,
    etatPropose: "A_DELIBERER",
    explication: null,
    regle: "R",
    regleVersion: 1,
    etatDecide: null,
    etatRetenu: "A_DELIBERER",
    verrou: 0,
    ...partiel,
  };
}

describe("onglets des dossiers", () => {
  it("garde un cas critique après la décision du jury", () => {
    const decide = situation({ etatDecide: "SOUS_CONDITION", etatRetenu: "SOUS_CONDITION" });
    expect(estCasCritique(decide)).toBe(true);
    expect(estNonStatue(decide)).toBe(false);
    expect(dansVue(decide, "critiques")).toBe(true);
    expect(dansVue(decide, "non-statues")).toBe(false);
  });

  it("classe une proposition non décidée parmi les non statués, pas parmi les cas critiques", () => {
    const admis = situation({ etatPropose: "ADMIS", etatRetenu: "ADMIS" });
    expect(dansVue(admis, "critiques")).toBe(false);
    expect(dansVue(admis, "non-statues")).toBe(true);
    expect(dansVue(admis, "tous")).toBe(true);
  });

  it("signale le cas critique et les notes manquantes", () => {
    expect(alertes(situation({ incomplete: true })).map((a) => texte(a.libelle))).toEqual([
      "Cas critique",
      "Notes manquantes",
    ]);
    expect(alertes(situation({ etatPropose: "ADMIS" }))).toEqual([]);
  });
});
