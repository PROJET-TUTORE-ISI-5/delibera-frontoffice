import { describe, expect, it } from "vitest";

import { texte, traducteur } from "@/test/langue";

import {
  actionVersion,
  compterParStatut,
  differences,
  filtrerRegles,
  lectureEnClair,
  porteeRegle,
  regleActiveDeLaPortee,
  resumeConditions,
  texteCondition,
} from "./libelles";
import type { ReglagesParametres, ReglePassageVue } from "./types";

const t = traducteur();

const ING1 = { id: 11, code: "ING1", libelle: "Ing 1" };
const ING2 = { id: 12, code: "ING2", libelle: "Ing 2" };

function regle(partielle: Partial<ReglePassageVue> = {}): ReglePassageVue {
  return {
    id: 1,
    code: "ING-N1-N2",
    libelle: "Passage d’Ing 1 en Ing 2",
    version: 1,
    statut: "ACTIVE",
    modifiable: false,
    dateEffet: "2026-09-01",
    dateActivation: "2026-09-01T08:00:00Z",
    combinaison: "ET",
    niveau: ING1,
    niveauArrivee: ING2,
    filiere: null,
    specialite: null,
    conditions: [
      {
        id: 1,
        ordre: 1,
        variable: "CREDITS_ANNUELS",
        operateur: "SUP_EGAL",
        valeur: 45,
        derogeable: true,
        seuilLimite: 42,
        niveau: null,
        ue: null,
      },
      {
        id: 2,
        ordre: 2,
        variable: "DETTE_NIVEAU",
        operateur: "EGAL",
        valeur: 0,
        derogeable: false,
        seuilLimite: null,
        niveau: ING1,
        ue: null,
      },
    ],
    deliberations: 0,
    ...partielle,
  };
}

describe("texteCondition", () => {
  it("écrit le seuil limite d'une condition dérogeable (SPEC.md § 3.1)", () => {
    const c = {
      variable: "CREDITS_ANNUELS",
      operateur: "SUP_EGAL",
      valeur: "45",
      derogeable: true,
      seuilLimite: "42",
    } as const;
    expect(texteCondition(t, c)).toBe("crédits annuels ≥ 45 (dérogeable jusqu’à 42)");
    expect(texteCondition(t, c, true)).toBe("crédits annuels ≥ 45 (dér. 42)");
  });

  it("dit qu'une condition dérogeable sans seuil n'ouvre aucune marge", () => {
    expect(
      texteCondition(t, {
        variable: "CREDITS_ANNUELS",
        operateur: "SUP_EGAL",
        valeur: 45,
        derogeable: true,
        seuilLimite: null,
      }),
    ).toMatch(/aucune marge/);
  });

  it("nomme le niveau d'une dette, l'UE exigée, et laisse « … » pour ce qui manque", () => {
    expect(
      texteCondition(t, {
        variable: "DETTE_NIVEAU",
        operateur: "EGAL",
        valeur: 0,
        derogeable: false,
        seuilLimite: null,
        niveau: "Ing 1",
      }),
    ).toBe("dette sur Ing 1 = 0");
    expect(
      texteCondition(t, {
        variable: "UE_VALIDEE",
        operateur: "EGAL",
        valeur: "1",
        derogeable: false,
        seuilLimite: "",
        ue: "GL301",
      }),
    ).toBe("UE GL301 validée");
    expect(
      texteCondition(t, {
        variable: "",
        operateur: "",
        valeur: "",
        derogeable: false,
        seuilLimite: "",
      }),
    ).toBe("… … …");
  });

  it("met les nombres à la française", () => {
    expect(
      texteCondition(t, {
        variable: "MOYENNE_ANNUELLE",
        operateur: "SUP",
        valeur: "9.5",
        derogeable: false,
        seuilLimite: null,
      }),
    ).toBe("moyenne annuelle > 9,5 / 20");
  });
});

describe("lectureEnClair", () => {
  it("reflète la saisie, ET ou OU compris", () => {
    const lecture = lectureEnClair(t, {
      niveau: "Ing 1",
      arrivee: "Ing 2",
      combinaison: "OU",
      conditions: [
        {
          variable: "CREDITS_ANNUELS",
          operateur: "SUP_EGAL",
          valeur: "45",
          derogeable: false,
          seuilLimite: "",
        },
      ],
    });
    expect(lecture).toEqual({
      titre: "De Ing 1 vers Ing 2 (toutes filières)",
      combinaison: "OU",
      conditions: ["Crédits annuels ≥ 45"],
    });
  });

  it("annonce la fin de parcours et la spécialité", () => {
    const lecture = lectureEnClair(t, {
      niveau: "Ing 5",
      arrivee: null,
      filiere: "ISI",
      specialite: "Génie logiciel",
      combinaison: "ET",
      conditions: [],
    });
    expect(lecture.titre).toBe("En fin de parcours, après Ing 5 (ISI · Génie logiciel)");
  });
});

describe("liste des règles", () => {
  it("résume portée et conditions", () => {
    expect(porteeRegle(t, regle())).toBe("Ing 1 → Ing 2 · toutes filières");
    expect(resumeConditions(t, regle())).toBe(
      "Crédits annuels ≥ 45 (dér. 42) ET dette sur Ing 1 = 0",
    );
  });

  it("filtre par statut et cherche sans tenir compte des accents", () => {
    const regles = [regle(), regle({ id: 2, code: "ING-N4-N5", statut: "BROUILLON" })];
    expect(filtrerRegles(t, regles, "BROUILLON", "").map((r) => r.id)).toEqual([2]);
    expect(filtrerRegles(t, regles, "TOUS", "n4").map((r) => r.id)).toEqual([2]);
    expect(compterParStatut(regles)).toEqual({ TOUS: 2, ACTIVE: 1, BROUILLON: 1, ARCHIVEE: 0 });
  });

  it("propose de reprendre un brouillon, de modifier une règle active, de voir une archive", () => {
    expect(texte(actionVersion({ statut: "BROUILLON", modifiable: true }, true))).toBe("Reprendre");
    expect(texte(actionVersion({ statut: "ACTIVE", modifiable: false }, true))).toBe("Modifier");
    expect(texte(actionVersion({ statut: "ARCHIVEE", modifiable: false }, true))).toBe("Voir");
    expect(texte(actionVersion({ statut: "ACTIVE", modifiable: false }, false))).toBe("Voir");
  });

  it("trouve la règle active d'une portée, filière comprise", () => {
    const regles = [regle(), regle({ id: 3, filiere: { id: 42, code: "ISI", libelle: "ISI" } })];
    expect(
      regleActiveDeLaPortee(regles, { niveauId: 11, filiereId: null, specialiteId: null })?.id,
    ).toBe(1);
    expect(
      regleActiveDeLaPortee(regles, { niveauId: 11, filiereId: 42, specialiteId: null })?.id,
    ).toBe(3);
    expect(
      regleActiveDeLaPortee(regles, { niveauId: 12, filiereId: null, specialiteId: null }),
    ).toBeUndefined();
  });
});

describe("differences", () => {
  it("liste les réglages changés d'une version à la suivante", () => {
    const avant: ReglagesParametres = {
      creditsAnnee: 60,
      noteValidation: 10,
      noteEliminatoire: 6,
      capitalisationEC: true,
      modeRattrapage: "REMPLACE_SN",
      modeMoyenne: "PONDEREE_PAR_CREDITS",
      combinaisonCC: "MOYENNE",
      traitementAbsence: "ZERO",
      delaiReclamationJours: 5,
      historiqueAnnees: 3,
      presumerCreditsAnterieurs: false,
      presumerTroncCommun: false,
    };
    expect(
      differences(t, avant, { ...avant, noteEliminatoire: 7, delaiReclamationJours: 7 }),
    ).toEqual(["Note éliminatoire 6 → 7", "Délai de réclamation 5 jours → 7 jours"]);
    expect(differences(t, avant, { ...avant, presumerTroncCommun: true })).toEqual([
      "Tronc commun réputé acquis non → oui",
    ]);
  });
});
