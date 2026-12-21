import { beforeEach, describe, expect, it } from "vitest";

import {
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "./fictif";
import {
  confirmerEnLotFictif,
  dossierFictif,
  releverFictif,
  statuerFictif,
} from "./fictif-dossier";

beforeEach(() => reinitialiserDeliberationsFictives());

const aDeliberer = () => situationsFictives(1).find((s) => s.creditsAnnuels === 42)!;

describe("dossiers de l'API fictive", () => {
  it("T03 : un dossier à 42 crédits a des options de relèvement", () => {
    const d = dossierFictif(aDeliberer().id);
    expect(d.situation.etatPropose).toBe("A_DELIBERER");
    expect(d.options.length).toBeGreaterThan(0);
    expect(d.enVigueur).toBe(true);
  });

  it("T07 : un dossier bloqué pour dette n'a aucune option", () => {
    const bloque = situationsFictives(1).find((s) => s.etatPropose === "BLOQUE_POUR_DETTE")!;
    const d = dossierFictif(bloque.id);
    expect(d.options).toHaveLength(0);
    expect(d.dettes.length).toBeGreaterThan(0);
  });

  it("refuse de statuer avant l'ouverture de la séance", () => {
    const s = aDeliberer();
    expect(() =>
      statuerFictif(s.propositionId, { etat: "ADMIS", motif: "M", maquetteUeIds: [], verrou: 0 }),
    ).toThrow(/séance/);
  });

  it("T04 : un relèvement crée une version ADMIS, l'ancienne reste consultable", () => {
    ouvrirSeanceFictive(1);
    const s = aDeliberer();
    const option = dossierFictif(s.id).options[0]!;
    const nouvelle = releverFictif(option.resultatEcId, {
      nouvelleNote: 10,
      motif: "Erreur de report",
      verrou: s.verrou,
    });
    expect(nouvelle.situation.version).toBe(2);
    expect(nouvelle.situation.creditsAnnuels).toBeGreaterThanOrEqual(45);
    expect(nouvelle.situation.etatPropose).toBe("ADMIS");
    expect(nouvelle.relevements).toHaveLength(1);

    const ancienne = dossierFictif(s.id);
    expect(ancienne.enVigueur).toBe(false);
    expect(ancienne.situation.etatPropose).toBe("A_DELIBERER");
    expect(ancienne.versions.map((v) => v.numero)).toEqual([1, 2]);
  });

  it("refuse une décision sur un verrou périmé (409)", () => {
    ouvrirSeanceFictive(1);
    const s = aDeliberer();
    statuerFictif(s.propositionId, { etat: "AJOURNE", motif: "M", maquetteUeIds: [], verrou: 0 });
    expect(() =>
      statuerFictif(s.propositionId, { etat: "ADMIS", motif: "M", maquetteUeIds: [], verrou: 0 }),
    ).toThrow(/modifié/);
  });

  it("confirme en lot, mais jamais un dossier à délibérer", () => {
    ouvrirSeanceFictive(1);
    const admis = situationsFictives(1)
      .filter((s) => s.etatPropose === "ADMIS")
      .slice(0, 2);
    expect(
      confirmerEnLotFictif(
        1,
        admis.map((s) => s.propositionId),
        "Conformes",
      ),
    ).toBe(2);
    expect(() => confirmerEnLotFictif(1, [aDeliberer().propositionId], "M")).toThrow(/refusées/);
  });
});
