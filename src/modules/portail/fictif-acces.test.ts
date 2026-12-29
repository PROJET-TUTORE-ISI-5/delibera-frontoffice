import { beforeEach, describe, expect, it } from "vitest";

import { deliberationsFictives } from "@/modules/deliberation/fictif";

import {
  accesFictifs,
  emettreCodeFictif,
  emettreCodesFictifs,
  reinitialiserAccesFictifs,
} from "./fictif-acces";

beforeEach(() => reinitialiserAccesFictifs());

describe("accès étudiants fictifs (décision 0048)", () => {
  const d = deliberationsFictives({})[0]!;

  it("émet les codes manquants, puis refuse s'il n'en manque plus", () => {
    const avant = accesFictifs(d.anneeId, d.niveauId);
    const manquants = avant.filter((a) => a.statut === "SANS_ACCES").length;
    expect(emettreCodesFictifs(d.anneeId, d.niveauId, false)).toBe(manquants);
    expect(accesFictifs(d.anneeId, d.niveauId).some((a) => a.statut === "SANS_ACCES")).toBe(false);
    expect(() => emettreCodesFictifs(d.anneeId, d.niveauId, false)).toThrow(/déjà un accès/);
  });

  it("donne un code lisible pour un étudiant", () => {
    const etudiant = accesFictifs(d.anneeId, d.niveauId)[1]!;
    const code = emettreCodeFictif(etudiant.etudiantId);
    expect(code.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(accesFictifs(d.anneeId, d.niveauId)[1]!.statut).toBe("CODE_EN_ATTENTE");
  });
});
