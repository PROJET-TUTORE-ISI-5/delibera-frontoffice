import { beforeEach, describe, expect, it } from "vitest";

import {
  deliberationFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
  stock,
} from "./fictif";
import { publierFictif, validerFictif } from "./fictif-cloture";
import {
  autoriserReouvertureFictive,
  cloturerReclamationFictive,
  demanderReouvertureFictive,
  ecsContestablesFictifs,
  enregistrerReclamationFictive,
  reclamationsFictives,
} from "./fictif-reclamations";

beforeEach(() => reinitialiserDeliberationsFictives());

function enregistrer(deliberationId = 3) {
  const s = situationsFictives(deliberationId)[0]!;
  return enregistrerReclamationFictive(deliberationId, {
    inscriptionAnnuelleId: s.inscriptionAnnuelleId,
    objet: "Contestation de la décision",
    motif: "Exemple fictif",
  });
}

describe("réclamations fictives", () => {
  it("liste les réclamations de la délibération, les plus récentes d'abord", () => {
    expect(reclamationsFictives(3).map((r) => r.numero)).toEqual(["REC-2026-002", "REC-2026-001"]);
    expect(reclamationsFictives(1)).toEqual([]);
  });

  it("enregistre une réclamation reçue, sur la décision ou sur un EC de la situation", () => {
    const r = enregistrer();
    expect(r).toMatchObject({ statut: "RECUE", resultatEcId: null, numero: "REC-2026-003" });
    const s = situationsFictives(3)[1]!;
    const ec = ecsContestablesFictifs(s.id)[0]!;
    const surEc = enregistrerReclamationFictive(3, {
      inscriptionAnnuelleId: s.inscriptionAnnuelleId,
      resultatEcId: ec.resultatEcId,
      objet: "Note mal reportée",
      motif: "Exemple fictif",
    });
    expect(surEc).toMatchObject({ resultatEcId: ec.resultatEcId, ec: ec.code });
    expect(() =>
      enregistrerReclamationFictive(3, {
        inscriptionAnnuelleId: s.inscriptionAnnuelleId,
        resultatEcId: 1,
        objet: "x",
        motif: "y",
      }),
    ).toThrow(/pas dans la situation/);
  });

  it("refuse avant la publication ou sans objet", () => {
    expect(() => enregistrer(1)).toThrow(/après la publication/);
    const s = situationsFictives(3)[0]!;
    expect(() =>
      enregistrerReclamationFictive(3, {
        inscriptionAnnuelleId: s.inscriptionAnnuelleId,
        objet: " ",
        motif: "y",
      }),
    ).toThrow(/obligatoires/);
  });

  it("enregistre puis clôt hors délai après le délai de réclamation", () => {
    stock().deliberations.find((x) => x.id === 3)!.datePublication = "2000-01-01";
    expect(enregistrer()).toMatchObject({ statut: "HORS_DELAI", dateCloture: expect.any(String) });
  });
});

describe("réouverture fictive", () => {
  it("suit demande, autorisation, nouvelle clôture puis acceptation", () => {
    const r = enregistrer();
    expect(() => cloturerReclamationFictive(r.id, "ACCEPTEE", "Corrigé")).toThrow(/Acceptée/);
    expect(() => demanderReouvertureFictive(r.id, " ")).toThrow(/obligatoire/);
    expect(demanderReouvertureFictive(r.id, "Erreur de saisie").statut).toBe("EN_INSTRUCTION");
    expect(() => demanderReouvertureFictive(r.id, "Encore")).toThrow(/reçue/);

    autoriserReouvertureFictive(3, r.id, "Erreur confirmée");
    expect(deliberationFictive(3).statut).toBe("ROUVERTE");
    expect(() => autoriserReouvertureFictive(3, r.id, "Encore")).toThrow(/en attente/);

    validerFictif(3);
    const d = deliberationFictive(3);
    expect(d).toMatchObject({ statut: "CLOTUREE", datePublication: null });
    publierFictif(3);
    expect(cloturerReclamationFictive(r.id, "ACCEPTEE", "Décision corrigée").statut).toBe(
      "ACCEPTEE",
    );
    expect(() => cloturerReclamationFictive(r.id, "REJETEE", "x")).toThrow(/déjà close/);
  });

  it("rejette sans réouverture et refuse l'autorisation d'une autre délibération", () => {
    const r = enregistrer();
    demanderReouvertureFictive(r.id, "Motif");
    expect(() => autoriserReouvertureFictive(1, r.id, "Motif")).toThrow(/en attente/);
    expect(cloturerReclamationFictive(r.id, "REJETEE", "Non fondée").statut).toBe("REJETEE");
    expect(() => cloturerReclamationFictive(enregistrer().id, "REJETEE", " ")).toThrow(
      /obligatoire/,
    );
  });
});
