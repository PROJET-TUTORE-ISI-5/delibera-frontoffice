import { beforeEach, describe, expect, it } from "vitest";

import {
  genererPVFictif,
  reinitialiserDocumentsFictifs,
  signerPVFictif,
} from "@/modules/documents/fictif";

import {
  deliberationFictive,
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "./fictif";
import { publierFictif, validerFictif } from "./fictif-cloture";
import { controlesFictifs, exigerControlesFictifs } from "./fictif-controles";
import { statuerFictif } from "./fictif-dossier";

beforeEach(() => {
  reinitialiserDeliberationsFictives();
  reinitialiserDocumentsFictifs();
});

const controle = (id: number, code: string) =>
  controlesFictifs(id).controles.find((c) => c.code === code);

function statuerTout(id: number) {
  for (const s of situationsFictives(id).filter((x) => x.etatPropose === "A_DELIBERER")) {
    statuerFictif(s.propositionId, {
      etat: "AJOURNE",
      motif: "Exemple",
      maquetteUeIds: [],
      verrou: s.verrou,
    });
  }
}

describe("contrôles fictifs (décision 0046)", () => {
  it("contrôle l'ouverture de la séance d'une délibération pré-délibérée", () => {
    const c = controlesFictifs(1);
    expect(deliberationFictive(1).statut).toBe("PRE_DELIBEREE");
    expect(c.etape).toBe("OUVERTURE_SEANCE");
    expect(c.controles.map((x) => x.code)).toEqual([
      "PRE_DELIBERATION_ABSENTE",
      "JURY_NON_CONSTITUE",
      "NOTES_SIGNALEES",
    ]);
    expect(controle(1, "PRE_DELIBERATION_ABSENTE")?.satisfait).toBe(true);
  });

  it("bloque la clôture tant qu'un dossier attend, avec des avertissements à part", () => {
    ouvrirSeanceFictive(1);
    const c = controlesFictifs(1);
    expect(c.etape).toBe("CLOTURE");
    expect(c.pret).toBe(false);
    expect(controle(1, "DOSSIERS_EN_ATTENTE")?.satisfait).toBe(false);
    expect(controle(1, "DECISIONS_ECARTEES")?.gravite).toBe("AVERTISSEMENT");
    statuerTout(1);
    expect(controlesFictifs(1).pret).toBe(true);
  });

  it("exige le PV signé après la clôture pour publier", () => {
    ouvrirSeanceFictive(1);
    statuerTout(1);
    validerFictif(1);
    expect(controlesFictifs(1).etape).toBe("PUBLICATION");
    expect(() => exigerControlesFictifs(1, "PV_NON_SIGNE")).toThrow(/PV/);

    signerPVFictif(genererPVFictif(1).id);
    expect(controlesFictifs(1).pret).toBe(true);
    expect(() => exigerControlesFictifs(1, "PV_NON_SIGNE")).not.toThrow();
    publierFictif(1);
    expect(controlesFictifs(1)).toMatchObject({ etape: null, pret: true, controles: [] });
  });
});
