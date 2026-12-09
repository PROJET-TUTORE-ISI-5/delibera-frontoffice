import { describe, expect, it } from "vitest";

import {
  aDesFiltres,
  depuisJour,
  ETAT_INITIAL,
  lireEtat,
  versJour,
  versParametresApi,
  versRecherche,
} from "./filtres";

describe("état du journal dans l'adresse", () => {
  it("lit les filtres, la page, la vue et l'entrée ouverte", () => {
    // Étant donné une adresse complète
    const parametres = {
      du: "2026-07-01",
      au: "2026-07-31",
      utilisateurId: "1201",
      action: "DECISION_JURY",
      entite: "SituationAcademique",
      entiteId: "5501",
      deliberationId: "3401",
      texte: "  ef24-0157 ",
      page: "3",
      vue: "chronologie",
      entree: "88001",
    };

    // Quand on la lit
    const etat = lireEtat(parametres);

    // Alors chaque valeur est reprise, le texte sans espaces autour
    expect(etat).toEqual({
      filtres: {
        du: "2026-07-01",
        au: "2026-07-31",
        utilisateurId: 1201,
        action: "DECISION_JURY",
        entite: "SituationAcademique",
        entiteId: 5501,
        deliberationId: 3401,
        texte: "ef24-0157",
      },
      page: 3,
      vue: "chronologie",
      entree: 88001,
    });
  });

  it("ignore les valeurs invalides", () => {
    // Étant donné des dates impossibles, des nombres invalides et une vue inconnue
    const etat = lireEtat({
      du: "2026-02-30",
      au: "31/07/2026",
      utilisateurId: "-4",
      entiteId: "abc",
      page: "0",
      vue: "graphique",
      entree: ["12", "13"],
      texte: "   ",
    });

    // Alors seules les valeurs valides restent
    expect(etat).toEqual({ filtres: {}, page: 1, vue: "tableau", entree: 12 });
  });

  it("écrit une adresse sans les valeurs par défaut", () => {
    expect(versRecherche(ETAT_INITIAL)).toBe("");
    expect(
      versRecherche({
        filtres: { action: "REFUS_ACCES", texte: "génie logiciel" },
        page: 2,
        vue: "chronologie",
        entree: 7,
      }),
    ).toBe("?action=REFUS_ACCES&texte=g%C3%A9nie+logiciel&vue=chronologie&page=2&entree=7");
  });

  it("donne à l'API une page comptée à partir de zéro", () => {
    expect(versParametresApi({ du: "2026-07-01", texte: "x" }, 3)).toEqual({
      du: "2026-07-01",
      texte: "x",
      page: 2,
    });
    expect(versParametresApi({ action: "REFUS_ACCES" })).toEqual({ action: "REFUS_ACCES" });
  });

  it("sait si un filtre est posé", () => {
    expect(aDesFiltres({})).toBe(false);
    expect(aDesFiltres({ texte: "" })).toBe(false);
    expect(aDesFiltres({ deliberationId: 3401 })).toBe(true);
  });

  it("convertit un jour du calendrier sans décalage de fuseau", () => {
    // Étant donné le 1er juillet à minuit, heure locale
    const date = new Date(2026, 6, 1);

    // Alors le jour reste le 1er, aller et retour
    expect(versJour(date)).toBe("2026-07-01");
    expect(depuisJour("2026-07-01")?.getDate()).toBe(1);
    expect(depuisJour(undefined)).toBeUndefined();
    expect(depuisJour("juillet")).toBeUndefined();
  });
});
