import { describe, expect, it } from "vitest";

import { ErreurApi } from "@/lib/api/probleme";

import { actionsFictives, detailFictif, pageFictive } from "./fictif";

describe("journal fictif", () => {
  it("pagine par 50, du plus récent au plus ancien", () => {
    // Quand on lit les deux pages du journal complet
    const premiere = pageFictive({}, 0);
    const seconde = pageFictive({}, 1);

    // Alors 64 entrées se répartissent en 50 et 14
    expect(premiere.totalElements).toBe(64);
    expect(premiere.totalPages).toBe(2);
    expect(premiere.content).toHaveLength(50);
    expect(seconde.content).toHaveLength(14);
    expect(premiere.content[0]!.dateAction > premiere.content[1]!.dateAction).toBe(true);
    expect(premiere.content[0]).not.toHaveProperty("ancienneValeur");
  });

  it("filtre comme l'API : action, auteur, objet, délibération, période et texte", () => {
    expect(
      pageFictive({ action: "DECISION_JURY" }, 0).content.every(
        (e) => e.action === "DECISION_JURY",
      ),
    ).toBe(true);
    expect(
      pageFictive({ utilisateurId: 1202 }, 0).content.every((e) => e.utilisateurId === 1202),
    ).toBe(true);
    expect(
      pageFictive({ deliberationId: 3401 }, 0).content.every((e) => e.deliberationId === 3401),
    ).toBe(true);
    expect(
      pageFictive({ entite: "Note", entiteId: 5502 }, 0).content.every(
        (e) => e.entite === "Note" && e.entiteId === 5502,
      ),
    ).toBe(true);
    // Recherche sans accent ni casse
    expect(pageFictive({ texte: "modele ines" }, 0).totalElements).toBeGreaterThan(0);
    // Jours de l'école, bornes incluses
    const jour = pageFictive({ du: "2026-07-10", au: "2026-07-10" }, 0);
    expect(jour.totalElements).toBeGreaterThan(0);
    expect(pageFictive({ du: "2027-01-01" }, 0).totalElements).toBe(0);
  });

  it("refuse une période dont le début suit la fin", () => {
    expect(() => pageFictive({ du: "2026-07-31", au: "2026-07-01" }, 0)).toThrow(ErreurApi);
  });

  it("donne le détail et l'historique de l'objet", () => {
    // Étant donné la première entrée, une décision du jury
    const detail = detailFictif(88000);

    // Alors ses valeurs et l'historique de la même situation sont donnés
    expect(detail?.entree.action).toBe("DECISION_JURY");
    expect(detail?.ancienneValeur).toEqual({ decision: "SOUS_CONDITION", ueExigees: ["ISI3101"] });
    expect(detail?.historique.every((h) => h.entite === "SituationAcademique")).toBe(true);
    expect(detailFictif(1)).toBeUndefined();
    expect(detailFictif(87996)?.historique).toHaveLength(1);
  });

  it("donne un libellé et une catégorie à chaque action", () => {
    expect(actionsFictives().every((a) => a.libelle && a.categorie)).toBe(true);
  });
});
