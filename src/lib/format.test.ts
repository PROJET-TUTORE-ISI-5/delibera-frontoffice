import { describe, expect, it } from "vitest";

import {
  creerFormatage,
  formaterCredits,
  formaterDate,
  formaterDateHeure,
  formaterDateLongue,
  formaterNote,
} from "./format";

describe("formaterNote (charte : virgule et deux décimales)", () => {
  it.each([
    [8.5, "8,50"],
    [10, "10,00"],
    ["12.25", "12,25"],
    [0, "0,00"],
  ])("%s -> %s", (note, attendu) => {
    expect(formaterNote(note)).toBe(attendu);
  });

  it.each([null, undefined, "", "abc"])("affiche un tiret pour %s", (note) => {
    expect(formaterNote(note as never)).toBe("—");
  });
});

describe("formaterCredits", () => {
  it("accorde le pluriel", () => {
    expect(formaterCredits(45)).toBe("45 crédits");
    expect(formaterCredits(1)).toBe("1 crédit");
    expect(formaterCredits(null)).toBe("—");
  });
});

describe("formaterDate (UTC stocké, fuseau de l'école à l'affichage)", () => {
  it("convertit dans le fuseau de l'école", () => {
    // 23 h 30 UTC le 31 décembre = 0 h 30 le 1er janvier à Douala (UTC+1)
    expect(formaterDate("2026-12-31T23:30:00Z", "Africa/Douala")).toBe("01/01/2027");
    expect(formaterDateHeure("2026-12-31T23:30:00Z", "Africa/Douala")).toBe("01/01/2027 00:30");
  });

  it("affiche un tiret pour une date absente ou illisible", () => {
    expect(formaterDate(null)).toBe("—");
    expect(formaterDate("pas une date")).toBe("—");
  });
});

describe("formaterDateLongue", () => {
  it("écrit le premier jour du mois « 1er »", () => {
    // Étant donné une date au 1er septembre, minuit à Douala
    const iso = "2026-08-31T23:00:00Z";
    // Quand on la met en forme
    const texte = formaterDateLongue(iso);
    // Alors le jour est écrit en ordinal
    expect(texte).toBe("1er septembre 2026");
  });

  it("écrit les autres jours en chiffres", () => {
    expect(formaterDateLongue("2027-08-31T12:00:00Z")).toBe("31 août 2027");
  });

  it("renvoie un tiret sans date", () => {
    expect(formaterDateLongue(undefined)).toBe("—");
  });
});

describe("creerFormatage (langue de l'interface)", () => {
  const en = creerFormatage("en");

  it("écrit les notes et les crédits à l'anglaise", () => {
    expect(en.formaterNote(8.5)).toBe("8.50");
    expect(en.formaterCredits(45)).toBe("45 credits");
    expect(en.formaterCredits(1)).toBe("1 credit");
  });

  it("garde l'ordre jour/mois/année et le fuseau de l'école", () => {
    expect(en.formaterDate("2026-12-31T23:30:00Z", "Africa/Douala")).toBe("01/01/2027");
    expect(en.formaterDateHeure("2026-12-31T23:30:00Z", "Africa/Douala")).toBe("01/01/2027 00:30");
  });

  it("n'écrit pas « 1er » en anglais", () => {
    expect(en.formaterDateLongue("2026-08-31T23:00:00Z")).toBe("1 September 2026");
  });

  it("garde le tiret pour une valeur absente", () => {
    expect(en.formaterNote(null)).toBe("—");
    expect(en.formaterDate(undefined)).toBe("—");
  });
});
