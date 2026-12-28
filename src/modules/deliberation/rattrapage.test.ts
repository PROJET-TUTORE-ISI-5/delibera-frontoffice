import { describe, expect, it } from "vitest";

import { texte } from "@/test/langue";

import {
  aEnvoyer,
  badgeLigne,
  compteurs,
  correspond,
  dansOnglet,
  lireSaisie,
  nombreDansOnglet,
  texteInitial,
} from "./rattrapage";
import type { LigneRattrapage } from "./types";

function ligne(l: Partial<LigneRattrapage>): LigneRattrapage {
  return {
    inscriptionPedagogiqueId: 1,
    inscriptionAnnuelleId: 10,
    matricule: "ETU-0001",
    nom: "EXEMPLE",
    prenom: "Éloïse",
    codeUE: "ISI1103",
    codeEC: "ISI1103-2",
    libelleEC: "Analyse 1",
    noteSessionNormale: 7,
    acquisSessionNormale: false,
    noteId: null,
    noteRattrapage: null,
    statut: null,
    dateSaisie: null,
    etat: "A_SAISIR",
    ...l,
  };
}

const SAISIE = ligne({
  inscriptionPedagogiqueId: 2,
  noteId: 20,
  noteRattrapage: 11.5,
  statut: "PRESENT",
  etat: "SAISIE",
});
const ABSENTE = ligne({
  inscriptionPedagogiqueId: 3,
  noteId: 30,
  statut: "ABSENT",
  etat: "ABSENTE",
});
const SIGNALEE = ligne({
  inscriptionPedagogiqueId: 4,
  noteId: 40,
  noteRattrapage: 13,
  statut: "PRESENT",
  acquisSessionNormale: true,
  etat: "SIGNALEE",
});
const A_SAISIR = ligne({});
const LIGNES = [A_SAISIR, SAISIE, ABSENTE, SIGNALEE];

describe("saisie d'une note de rattrapage", () => {
  it("lit une note sur 20, avec virgule ou point, et ABS", () => {
    expect(lireSaisie("11,5")).toEqual({ type: "note", valeur: 11.5, statut: "PRESENT" });
    expect(lireSaisie(" 9.25 ")).toEqual({ type: "note", valeur: 9.25, statut: "PRESENT" });
    expect(lireSaisie("abs")).toEqual({ type: "note", valeur: null, statut: "ABSENT" });
    expect(lireSaisie("")).toEqual({ type: "vide" });
    expect(lireSaisie("21")).toEqual({
      type: "erreur",
      message: "deliberation.rattrapage.horsBornes",
    });
    expect(lireSaisie("-1").type).toBe("erreur");
    expect(lireSaisie("12,345").type).toBe("erreur");
    expect(lireSaisie("douze").type).toBe("erreur");
  });

  it("affiche la note enregistrée", () => {
    expect(texteInitial(SAISIE)).toBe("11,50");
    expect(texteInitial(ABSENTE)).toBe("ABS");
    expect(texteInitial(A_SAISIR)).toBe("");
  });

  it("n'envoie que les notes changées et compte les saisies invalides", () => {
    const { notes, invalides } = aEnvoyer(LIGNES, {
      1: "12",
      2: "11,50",
      3: "8",
      4: "25",
    });
    expect(notes).toEqual([
      { inscriptionPedagogiqueId: 1, valeur: 12, statut: "PRESENT" },
      { inscriptionPedagogiqueId: 3, valeur: 8, statut: "PRESENT" },
    ]);
    expect(invalides).toBe(1);
    expect(aEnvoyer(LIGNES, { 3: "ABS", 1: "" }).notes).toEqual([]);
  });
});

describe("tableau du rattrapage", () => {
  it("compte comme la maquette : saisies sans les absences ni les signalées", () => {
    expect(compteurs(LIGNES)).toEqual({
      attendues: 4,
      saisies: 1,
      absences: 1,
      aSaisir: 1,
      signalees: 1,
    });
  });

  it("range les absences dans l'onglet des saisies", () => {
    expect(nombreDansOnglet(LIGNES, "saisies")).toBe(2);
    expect(dansOnglet(SIGNALEE, "signalees")).toBe(true);
    expect(dansOnglet(SIGNALEE, "saisies")).toBe(false);
    expect(nombreDansOnglet(LIGNES, "toutes")).toBe(4);
  });

  it("cherche sans tenir compte des accents ni de la casse", () => {
    expect(correspond(A_SAISIR, "eloise")).toBe(true);
    expect(correspond(A_SAISIR, "analyse")).toBe(true);
    expect(correspond(A_SAISIR, "isi1103-2")).toBe(true);
    expect(correspond(A_SAISIR, "Anglais")).toBe(false);
  });

  it("donne le badge de la ligne, saisie en cours comprise", () => {
    expect(texte(badgeLigne(A_SAISIR, undefined).libelle)).toBe("À saisir");
    expect(badgeLigne(A_SAISIR, "21")).toEqual({
      libelle: "deliberation.rattrapage.horsBornes",
      variant: "red",
    });
    expect(texte(badgeLigne(A_SAISIR, "12").libelle)).toBe("Non enregistrée");
    expect(texte(badgeLigne(SIGNALEE, undefined).libelle)).toBe("EC déjà validé");
    expect(texte(badgeLigne(ABSENTE, undefined).libelle)).toBe("Absent");
    expect(texte(badgeLigne({ ...SIGNALEE, etat: "CONFIRMEE" }, undefined).libelle)).toBe(
      "Confirmée",
    );
  });
});
