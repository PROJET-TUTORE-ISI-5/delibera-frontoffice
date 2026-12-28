import { describe, expect, it } from "vitest";

import { texte } from "@/test/langue";

import { actionJury as action, dansOnglet, etatJury, libelleEtatJury as libelle } from "./jurys";

const actionJury = (e: Parameters<typeof action>[0]) => texte(action(e));
const libelleEtatJury = (...a: Parameters<typeof libelle>) => texte(libelle(...a));
import type { MembreJuryVue } from "./types";

const membre = (qualite: MembreJuryVue["qualite"], id = 1): MembreJuryVue => ({
  utilisateurId: id,
  nomComplet: `Personne ${id}`,
  qualite,
  dateDesignation: "2026-11-20",
  compteActif: true,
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

  it("signale les comptes désignés devenus inactifs, sauf une fois le jury figé", () => {
    const inactif = { ...membre("MEMBRE", 2), compteActif: false };
    const jury = [membre("PRESIDENT", 1), inactif];
    expect(etatJury({ jury, statut: "PRE_DELIBEREE" })).toBe("COMPTE_INACTIF");
    expect(etatJury({ jury: [inactif], statut: "EN_PREPARATION" })).toBe("COMPTE_INACTIF");
    expect(etatJury({ jury, statut: "CLOTUREE" })).toBe("FIGE");
    expect(libelleEtatJury("COMPTE_INACTIF", { jury })).toBe("1 compte inactif");
    const deux = [{ ...membre("PRESIDENT", 1), compteActif: false }, inactif];
    expect(libelleEtatJury("COMPTE_INACTIF", { jury: deux })).toBe("2 comptes inactifs");
    expect(libelleEtatJury("COMPLET", { jury })).toBe("Complet");
    expect(actionJury("COMPTE_INACTIF")).toBe("Corriger");
    expect(dansOnglet("COMPTE_INACTIF", "A_COMPLETER")).toBe(true);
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
