import { beforeEach, describe, expect, it } from "vitest";

import {
  lancerPreDeliberationFictive,
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
} from "./fictif";
import {
  confirmerRattrapageFictif,
  exclureRattrapageFictif,
  rattrapageFictif,
  reinitialiserRattrapageFictif,
  saisirRattrapageFictif,
} from "./fictif-rattrapage";

beforeEach(() => {
  reinitialiserDeliberationsFictives();
  reinitialiserRattrapageFictif();
});

const codeDe = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe("résultats de rattrapage fictifs", () => {
  it("n'attend rien avant la pré-délibération", () => {
    const vue = rattrapageFictif(2);
    expect(vue.calculDisponible).toBe(false);
    expect(vue.lignes).toEqual([]);
  });

  it("déduit des notes attendues, saisies, absentes et signalées", () => {
    const vue = rattrapageFictif(1);
    expect(vue.modifiable).toBe(true);
    const etats = new Set(vue.lignes.map((l) => l.etat));
    expect([...etats].sort()).toEqual(["ABSENTE", "A_SAISIR", "SAISIE", "SIGNALEE"]);
    expect(vue.lignes.filter((l) => l.etat === "SIGNALEE")).toHaveLength(2);
    expect(vue.notesApresCalcul).toBeGreaterThan(0);
  });

  it("enregistre toutes les notes ou aucune", () => {
    const [a, b] = rattrapageFictif(1).lignes.filter((l) => l.etat === "A_SAISIR");
    expect(
      codeDe(() =>
        saisirRattrapageFictif(1, [
          { inscriptionPedagogiqueId: a!.inscriptionPedagogiqueId, valeur: 12, statut: "PRESENT" },
          { inscriptionPedagogiqueId: b!.inscriptionPedagogiqueId, valeur: 21, statut: "PRESENT" },
        ]),
      ),
    ).toBe("NOTE_INVALIDE");
    expect(
      rattrapageFictif(1).lignes.find(
        (l) => l.inscriptionPedagogiqueId === a!.inscriptionPedagogiqueId,
      )?.etat,
    ).toBe("A_SAISIR");

    const vue = saisirRattrapageFictif(1, [
      { inscriptionPedagogiqueId: a!.inscriptionPedagogiqueId, valeur: 12, statut: "PRESENT" },
      { inscriptionPedagogiqueId: b!.inscriptionPedagogiqueId, valeur: null, statut: "ABSENT" },
    ]);
    const etat = (id: number) => vue.lignes.find((l) => l.inscriptionPedagogiqueId === id)?.etat;
    expect(etat(a!.inscriptionPedagogiqueId)).toBe("SAISIE");
    expect(etat(b!.inscriptionPedagogiqueId)).toBe("ABSENTE");
  });

  it("confirme puis exclut une note signalée ; refuse une note non signalée", () => {
    const vue = rattrapageFictif(1);
    const signalee = vue.lignes.find((l) => l.etat === "SIGNALEE")!;
    const saisie = vue.lignes.find((l) => l.etat === "SAISIE")!;
    expect(codeDe(() => confirmerRattrapageFictif(1, saisie.noteId!))).toBe("NOTE_NON_SIGNALEE");
    const confirmee = confirmerRattrapageFictif(1, signalee.noteId!);
    expect(confirmee.lignes.find((l) => l.noteId === signalee.noteId)?.etat).toBe("CONFIRMEE");
    const apres = exclureRattrapageFictif(1, signalee.noteId!);
    expect(apres.lignes.some((l) => l.noteId === signalee.noteId)).toBe(false);
  });

  it("efface le bandeau après la relance et ferme la saisie à la séance", () => {
    lancerPreDeliberationFictive(1);
    expect(rattrapageFictif(1).notesApresCalcul).toBe(0);
    ouvrirSeanceFictive(1);
    expect(rattrapageFictif(1).modifiable).toBe(false);
    const ligne = rattrapageFictif(1).lignes.find((l) => l.etat === "A_SAISIR")!;
    expect(
      codeDe(() =>
        saisirRattrapageFictif(1, [
          {
            inscriptionPedagogiqueId: ligne.inscriptionPedagogiqueId,
            valeur: 12,
            statut: "PRESENT",
          },
        ]),
      ),
    ).toBe("RATTRAPAGE_CLOS");
  });
});
