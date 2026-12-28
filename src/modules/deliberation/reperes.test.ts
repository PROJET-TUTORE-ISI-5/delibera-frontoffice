import { describe, expect, it } from "vitest";

import type { ProcesVerbalVue } from "@/modules/documents/types";
import type { ConditionVue } from "@/modules/regles/types";

import {
  aujourdhuiDans,
  dateCourte,
  dernierPvSigne,
  etatDelai,
  seuilCommun,
  texteDelai as delai,
  versionsFigees,
  texteSeuils as seuils,
} from "./reperes";
import type { DeliberationVue, RegleFigee } from "./types";
import { formatage, traducteur } from "@/test/langue";

const texteSeuils = (r: readonly RegleFigee[]) => seuils(traducteur(), formatage(), r);
const texteDelai = (e: Parameters<typeof delai>[1]) => delai(traducteur(), e);

const credits = (valeur: number, seuilLimite: number | null): ConditionVue => ({
  id: 1,
  ordre: 1,
  variable: "CREDITS_ANNUELS",
  operateur: "SUP_EGAL",
  valeur,
  derogeable: seuilLimite !== null,
  seuilLimite,
  niveau: null,
  ue: null,
});

const regle = (filiere: string | null, conditions?: ConditionVue[]): RegleFigee => ({
  id: 1,
  code: `R-${filiere}`,
  version: 1,
  filiere,
  specialite: null,
  conditions,
});

describe("seuils des règles figées", () => {
  it("donne le seuil commun", () => {
    const regles = [regle("TC", [credits(45, 42)]), regle("GI", [credits(45, 42)])];
    expect(texteSeuils(regles)).toBe("seuil 45 crédits, seuil limite 42");
    expect(seuilCommun(regles)).toEqual({ filiere: null, seuil: 45, seuilLimite: 42 });
  });

  it("donne les seuils par filière s'ils diffèrent", () => {
    expect(texteSeuils([regle("TC", [credits(45, 42)]), regle("GI", [credits(50, null)])])).toBe(
      "TC : seuil 45, seuil limite 42 · GI : seuil 50",
    );
  });

  it("ne dit rien sans condition sur les crédits annuels ou avant la décision 0033", () => {
    expect(texteSeuils([regle("TC")])).toBeUndefined();
    expect(texteSeuils([])).toBeUndefined();
    expect(seuilCommun([regle("TC")])).toBeUndefined();
  });
});

describe("délai de réclamation", () => {
  const d = (fin: string | null) =>
    ({ finDelaiReclamation: fin, delaiReclamationJours: 7 }) as DeliberationVue;

  it("compte les jours restants jusqu'au dernier jour inclus", () => {
    expect(texteDelai(etatDelai(d("2026-07-20"), "2026-07-17")!)).toBe(
      "Délai ouvert jusqu’au 20/07/2026 · 3 jours restants",
    );
    expect(texteDelai(etatDelai(d("2026-07-20"), "2026-07-19")!)).toBe(
      "Délai ouvert jusqu’au 20/07/2026 · 1 jour restant",
    );
    expect(texteDelai(etatDelai(d("2026-07-20"), "2026-07-20")!)).toBe(
      "Délai ouvert jusqu’au 20/07/2026 · dernier jour",
    );
    expect(delai(traducteur("en"), etatDelai(d("2026-07-20"), "2026-07-17")!)).toBe(
      "Claim period open until 20/07/2026 · 3 days left",
    );
    expect(texteDelai(etatDelai(d("2026-07-20"), "2026-07-21")!)).toBe(
      "Délai de réclamation clos depuis le 20/07/2026",
    );
    expect(etatDelai(d(null), "2026-07-21")).toBeUndefined();
  });

  it("prend la date du jour dans le fuseau de l'école", () => {
    const tard = new Date("2026-07-20T23:30:00Z");
    expect(aujourdhuiDans("Africa/Douala", tard)).toBe("2026-07-21");
    expect(aujourdhuiDans("UTC", tard)).toBe("2026-07-20");
    expect(dateCourte("2026-07-20")).toBe("20/07/2026");
  });
});

describe("PV signé", () => {
  const pv = (version: number, dateSignature: string | null) =>
    ({ version, dateSignature }) as ProcesVerbalVue;

  it("prend la dernière version signée", () => {
    expect(dernierPvSigne([pv(3, null), pv(2, "2026-07-14T10:00:00"), pv(1, "x")])?.version).toBe(
      2,
    );
    expect(dernierPvSigne([pv(1, null)])).toBeUndefined();
    expect(dernierPvSigne(null)).toBeUndefined();
  });
});

describe("versions figées (décision API 0041)", () => {
  it("ne fige les versions qu'à partir de l'ouverture de la séance", () => {
    expect(versionsFigees("EN_PREPARATION")).toBe(false);
    expect(versionsFigees("PRE_DELIBEREE")).toBe(false);
    expect(versionsFigees("EN_SEANCE")).toBe(true);
    expect(versionsFigees("CLOTUREE")).toBe(true);
  });
});
