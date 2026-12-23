import { beforeEach, describe, expect, it } from "vitest";

import {
  deliberationFictive,
  deliberationsFictives,
  reinitialiserDeliberationsFictives,
} from "./fictif";
import {
  autoriserReouvertureFictive,
  demanderReouvertureFictive,
  reclamationsFictives,
} from "./fictif-reclamations";

beforeEach(() => reinitialiserDeliberationsFictives());

describe("repères de la délibération fictive (décision 0033)", () => {
  it("donne les seuils figés et le délai, la fin du délai après la publication", () => {
    const pre = deliberationFictive(1);
    expect(pre.regles[0]?.conditions?.[0]).toMatchObject({ valeur: 45, seuilLimite: 42 });
    expect(pre.delaiReclamationJours).toBe(7);
    expect(pre.finDelaiReclamation).toBeNull();
    expect(deliberationFictive(2).delaiReclamationJours).toBeNull();

    const publiee = deliberationFictive(3);
    const fin = new Date(Date.parse(`${publiee.datePublication}T00:00:00Z`) + 7 * 86_400_000);
    expect(publiee.finDelaiReclamation).toBe(fin.toISOString().slice(0, 10));
    expect(publiee.reouverture).toBeNull();
    // Comme l'API : la liste ne porte pas les repères.
    expect(deliberationsFictives({})[0]?.finDelaiReclamation).toBeUndefined();
  });

  it("nomme la réclamation qui a rouvert", () => {
    const recue = reclamationsFictives(3).find((r) => r.statut === "RECUE")!;
    demanderReouvertureFictive(recue.id, "Copie vérifiée");
    autoriserReouvertureFictive(3, recue.id, "Erreur confirmée");
    expect(deliberationFictive(3).reouverture).toMatchObject({
      numero: recue.numero,
      matricule: recue.matricule,
    });
  });
});
