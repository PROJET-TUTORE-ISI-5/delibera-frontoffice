import { describe, expect, it } from "vitest";

import {
  cheminApresChangement,
  deliberationDuChemin,
  type EntreeSelecteur,
  entreesSelecteur,
  liensDeliberation,
  parAnnee,
} from "./navigation";
import type { DeliberationVue } from "./types";

const entree = (partiel: Partial<EntreeSelecteur>): EntreeSelecteur => ({
  id: 1,
  niveauCode: "ING1",
  cycleLibelle: "Cycle Ingénieur",
  anneeCode: "2026-2027",
  statut: "PRE_DELIBEREE",
  membre: false,
  president: false,
  ...partiel,
});

const AUCUN = { documents: false, reclamations: false, jury: false, rattrapage: false };

describe("sélecteur de délibération", () => {
  it("lit la délibération de la page ouverte", () => {
    expect(deliberationDuChemin("/deliberations/12")).toBe(12);
    expect(deliberationDuChemin("/deliberations/12/dossiers/5")).toBe(12);
    expect(deliberationDuChemin("/deliberations/precedentes")).toBeUndefined();
    expect(deliberationDuChemin("/deliberations")).toBeUndefined();
    expect(deliberationDuChemin("/statistiques")).toBeUndefined();
  });

  it("garde la page si elle existe pour l'autre délibération", () => {
    expect(cheminApresChangement("/deliberations/3/proces-verbaux", 1)).toBe(
      "/deliberations/1/proces-verbaux",
    );
    expect(cheminApresChangement("/deliberations/3/jury", 1)).toBe("/deliberations/1/jury");
    expect(cheminApresChangement("/deliberations/3/rattrapage", 1)).toBe(
      "/deliberations/1/rattrapage",
    );
    expect(cheminApresChangement("/deliberations/3/dossiers/300", 1)).toBe("/deliberations/1");
    expect(cheminApresChangement("/statistiques", 1)).toBe("/deliberations/1");
  });

  it("marque les jurys de l'utilisateur et groupe par année", () => {
    const d = (id: number, anneeCode: string) => ({ id, anneeCode }) as DeliberationVue;
    const entrees = entreesSelecteur(
      [d(1, "2026-2027"), d(3, "2025-2026"), d(2, "2026-2027")],
      [{ deliberationId: 3, qualite: "PRESIDENT" }],
    );
    expect(entrees.find((e) => e.id === 3)).toMatchObject({ membre: true, president: true });
    expect(entrees.find((e) => e.id === 1)).toMatchObject({ membre: false, president: false });
    expect(parAnnee(entrees).map((g) => [g.annee, g.entrees.map((e) => e.id)])).toEqual([
      ["2026-2027", [1, 2]],
      ["2025-2026", [3]],
    ]);
  });

  it("propose les liens selon le statut et les droits", () => {
    const cles = (e: EntreeSelecteur, droits = AUCUN) =>
      liensDeliberation(e, droits).map((l) => l.cle);
    expect(cles(entree({ statut: "EN_PREPARATION" }), { ...AUCUN, documents: true })).toEqual([
      "suivi",
    ]);
    expect(cles(entree({ membre: true }))).toEqual(["suivi", "rattrapage", "proces-verbaux"]);
    expect(cles(entree({ statut: "EN_PREPARATION" }), { ...AUCUN, rattrapage: true })).toEqual([
      "suivi",
      "rattrapage",
    ]);
    expect(cles(entree({ statut: "CLOTUREE", membre: true, president: true }))).toEqual([
      "suivi",
      "rattrapage",
      "proces-verbaux",
      "reclamations",
    ]);
    expect(
      cles(entree({ statut: "ROUVERTE" }), { ...AUCUN, reclamations: true, jury: true }),
    ).toEqual(["suivi", "reclamations", "jury"]);
  });
});
