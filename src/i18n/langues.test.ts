import { describe, expect, it } from "vitest";

import { estLangue, langueDeLaRequete, langueDuNavigateur } from "./langues";

describe("langues", () => {
  it("reconnaît les langues proposées", () => {
    expect(estLangue("fr")).toBe(true);
    expect(estLangue("en")).toBe(true);
    expect(estLangue("de")).toBe(false);
    expect(estLangue(undefined)).toBe(false);
  });

  it("lit la langue préférée du navigateur, poids compris", () => {
    expect(langueDuNavigateur("en-US,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(langueDuNavigateur("de-DE,fr;q=0.5,en;q=0.7")).toBe("en");
    expect(langueDuNavigateur("fr-CM")).toBe("fr");
    expect(langueDuNavigateur("en;q=0,fr;q=0.1")).toBe("fr");
  });

  it("ne trouve rien sans langue proposée", () => {
    expect(langueDuNavigateur("de,es;q=0.8")).toBeUndefined();
    expect(langueDuNavigateur("")).toBeUndefined();
    expect(langueDuNavigateur(null)).toBeUndefined();
  });

  it("préfère le choix enregistré, puis le navigateur, puis le français", () => {
    expect(langueDeLaRequete("en", "fr")).toBe("en");
    expect(langueDeLaRequete("xx", "en-GB")).toBe("en");
    expect(langueDeLaRequete(undefined, "de")).toBe("fr");
    expect(langueDeLaRequete(undefined, null)).toBe("fr");
  });
});
