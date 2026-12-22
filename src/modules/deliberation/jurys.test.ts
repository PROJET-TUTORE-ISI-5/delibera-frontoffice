import { describe, expect, it } from "vitest";

import { actionJury, dansOnglet, etatJury } from "./jurys";
import type { MembreJuryVue } from "./types";

const membre = (qualite: MembreJuryVue["qualite"], id = 1): MembreJuryVue => ({
  utilisateurId: id,
  nomComplet: `Personne ${id}`,
  qualite,
  dateDesignation: "2026-11-20",
});

describe("état du jury", () => {
  it("se déduit de la composition et du statut", () => {
    expect(etatJury({ jury: [], statut: "EN_PREPARATION" })).toBe("A_CONSTITUER");
    expect(etatJury({ jury: [membre("MEMBRE")], statut: "EN_PREPARATION" })).toBe("SANS_PRESIDENT");
    expect(etatJury({ jury: [membre("PRESIDENT")], statut: "EN_PREPARATION" })).toBe("SANS_MEMBRE");
    const complet = [membre("PRESIDENT", 1), membre("MEMBRE", 2)];
    expect(etatJury({ jury: complet, statut: "ROUVERTE" })).toBe("COMPLET");
    expect(etatJury({ jury: complet, statut: "CLOTUREE" })).toBe("FIGE");
  });

  it("donne l'action et l'onglet", () => {
    expect(actionJury("A_CONSTITUER")).toBe("Constituer");
    expect(actionJury("SANS_PRESIDENT")).toBe("Compléter");
    expect(actionJury("COMPLET")).toBe("Modifier");
    expect(actionJury("FIGE")).toBe("Voir");
    expect(dansOnglet("SANS_MEMBRE", "A_COMPLETER")).toBe(true);
    expect(dansOnglet("FIGE", "COMPLETS")).toBe(false);
    expect(dansOnglet("FIGE", "TOUTES")).toBe(true);
  });
});
