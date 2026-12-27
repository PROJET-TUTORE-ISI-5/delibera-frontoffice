// Tests de fonctions qui touchent au document et au stockage : jsdom plutôt que Node.
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CLE_THEME,
  SCRIPT_THEME,
  appliquerTheme,
  enregistrerTheme,
  lireTheme,
  resoudre,
} from "./theme";
import { basculerTheme } from "./use-theme";

/** Simule le réglage du système (prefers-color-scheme). */
function systeme(sombre: boolean) {
  window.matchMedia = vi.fn(
    (requete: string) =>
      ({
        matches: sombre && requete.includes("dark"),
        media: requete,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

const racine = () => document.documentElement;
const sombre = () => racine().classList.contains("dark");

beforeEach(() => {
  window.localStorage.clear();
  racine().classList.remove("dark");
  racine().style.colorScheme = "";
});

afterEach(() => vi.restoreAllMocks());

describe("thème", () => {
  it("vaut « système » sans choix enregistré ou avec une valeur inconnue", () => {
    expect(lireTheme()).toBe("systeme");
    window.localStorage.setItem(CLE_THEME, "violet");
    expect(lireTheme()).toBe("systeme");
  });

  it("résout « système » d'après le réglage de l'appareil", () => {
    expect(resoudre("systeme", true)).toBe("sombre");
    expect(resoudre("systeme", false)).toBe("clair");
    expect(resoudre("clair", true)).toBe("clair");
    expect(resoudre("sombre", false)).toBe("sombre");
  });

  it("pose la classe dark et color-scheme pour le thème sombre, les retire pour le clair", () => {
    systeme(false);
    expect(appliquerTheme("sombre")).toBe("sombre");
    expect(sombre()).toBe(true);
    expect(racine().style.colorScheme).toBe("dark");

    expect(appliquerTheme("clair")).toBe("clair");
    expect(sombre()).toBe(false);
    expect(racine().style.colorScheme).toBe("light");
  });

  it("enregistre le choix, efface la clé pour « système » et prévient l'onglet", () => {
    systeme(true);
    const ecouteur = vi.fn();
    window.addEventListener("delibera:theme", ecouteur);

    enregistrerTheme("clair");
    expect(window.localStorage.getItem(CLE_THEME)).toBe("clair");
    expect(sombre()).toBe(false);

    enregistrerTheme("systeme");
    expect(window.localStorage.getItem(CLE_THEME)).toBeNull();
    expect(sombre()).toBe(true);
    expect(ecouteur).toHaveBeenCalledTimes(2);
    window.removeEventListener("delibera:theme", ecouteur);
  });

  it("bascule vers l'opposé du thème affiché, système compris", () => {
    systeme(true);
    basculerTheme();
    expect(lireTheme()).toBe("clair");
    basculerTheme();
    expect(lireTheme()).toBe("sombre");
  });

  describe("script exécuté avant l'affichage", () => {
    const executer = () => new Function(SCRIPT_THEME)();

    it("applique le choix enregistré", () => {
      systeme(false);
      window.localStorage.setItem(CLE_THEME, "sombre");
      executer();
      expect(sombre()).toBe(true);
      expect(racine().style.colorScheme).toBe("dark");
    });

    it("suit le système sans choix, et le choix « clair » l'emporte sur un système sombre", () => {
      systeme(true);
      executer();
      expect(sombre()).toBe(true);

      racine().classList.remove("dark");
      window.localStorage.setItem(CLE_THEME, "clair");
      executer();
      expect(sombre()).toBe(false);
      expect(racine().style.colorScheme).toBe("light");
    });
  });
});
