import { describe, expect, it } from "vitest";

import {
  champRefuse,
  planifierAffectations,
  versDonneesAffectation,
  versValeursAffectation,
  type AffectationDemandee,
} from "./affectations";
import type { Affectation, DonneesAffectation } from "./types";

function affectation(id: number, partiel: Partial<Affectation> = {}): Affectation {
  return {
    id,
    roleId: 2,
    roleCode: "GESTIONNAIRE",
    roleLibelle: "Gestionnaire académique",
    typePerimetre: "CYCLE",
    perimetreId: 20,
    perimetreLibelle: "Cycle A",
    dateDebut: "2026-09-01",
    dateFin: null,
    valide: true,
    ...partiel,
  };
}

/** Contenu d'une affectation existante, tel que le formulaire le renvoie sans changement. */
function inchangee(a: Affectation): AffectationDemandee {
  const { roleId, typePerimetre, perimetreId, dateDebut, dateFin } = a;
  return { id: a.id, donnees: { roleId, typePerimetre, perimetreId, dateDebut, dateFin } };
}

const AUDITEUR_ECOLE: DonneesAffectation = {
  roleId: 3,
  typePerimetre: "ECOLE",
  perimetreId: null,
  dateDebut: "2026-09-01",
  dateFin: "2027-07-31",
};

describe("versDonneesAffectation et versValeursAffectation", () => {
  it("passe de la ligne du formulaire au corps de l'API (nombres, null pour l'école et sans fin)", () => {
    expect(
      versDonneesAffectation({
        affectationId: "",
        roleId: "3",
        typePerimetre: "ECOLE",
        perimetreId: "20",
        debut: "2026-09-01",
        fin: "",
      }),
    ).toEqual({
      roleId: 3,
      typePerimetre: "ECOLE",
      perimetreId: null,
      dateDebut: "2026-09-01",
      dateFin: null,
    });
  });

  it("reprend une affectation de la fiche avec son identifiant", () => {
    expect(versValeursAffectation(affectation(301, { dateFin: "2027-08-31" }))).toEqual({
      affectationId: "301",
      roleId: "2",
      typePerimetre: "CYCLE",
      perimetreId: "20",
      debut: "2026-09-01",
      fin: "2027-08-31",
    });
  });
});

describe("planifierAffectations", () => {
  const a301 = affectation(301);
  const a302 = affectation(302, { roleId: 3, typePerimetre: "ECOLE", perimetreId: null });

  it("ne fait aucun appel quand rien ne change", () => {
    expect(planifierAffectations([a301, a302], [inchangee(a301), inchangee(a302)])).toEqual({
      aAjouter: [],
      aRetirer: [],
    });
  });

  it("retire les rôles enlevés du formulaire et ajoute les nouveaux, avec leur position", () => {
    const plan = planifierAffectations(
      [a301, a302],
      [inchangee(a301), { id: null, donnees: AUDITEUR_ECOLE }],
    );
    expect(plan).toEqual({ aAjouter: [{ index: 1, donnees: AUDITEUR_ECOLE }], aRetirer: [302] });
  });

  it("remplace une affectation modifiée : l'API ne modifie pas, elle ajoute et retire", () => {
    const modifiee = inchangee(a301);
    modifiee.donnees = { ...modifiee.donnees, dateFin: "2027-08-31" };
    expect(planifierAffectations([a301], [modifiee])).toEqual({
      aAjouter: [{ index: 0, donnees: modifiee.donnees }],
      aRetirer: [301],
    });
  });

  it("ne recrée pas un rôle déjà ajouté lors d'un enregistrement interrompu", () => {
    // Étant donné un premier envoi qui a créé 303 avant un refus, et le même formulaire renvoyé
    const a303 = affectation(303, { ...AUDITEUR_ECOLE });
    const plan = planifierAffectations(
      [a301, a303],
      [inchangee(a301), { id: null, donnees: AUDITEUR_ECOLE }],
    );
    // Alors rien n'est ajouté ni retiré
    expect(plan).toEqual({ aAjouter: [], aRetirer: [] });
  });

  it("ajoute deux fois un rôle demandé deux fois, même s'il existe une fois", () => {
    const plan = planifierAffectations(
      [a301],
      [inchangee(a301), { id: null, donnees: inchangee(a301).donnees }],
    );
    expect(plan.aAjouter).toHaveLength(1);
    expect(plan.aRetirer).toEqual([]);
  });
});

describe("champRefuse", () => {
  it("place chaque refus de l'API sous le champ de la ligne qui le concerne", () => {
    expect(champRefuse("PERIMETRE_INTROUVABLE")).toBe("perimetreId");
    expect(champRefuse("PERIMETRE_INVALIDE")).toBe("perimetreId");
    expect(champRefuse("DATE_DEBUT_OBLIGATOIRE")).toBe("debut");
    expect(champRefuse("PERIODE_INVALIDE")).toBe("fin");
    expect(champRefuse("ROLE_INCOMPATIBLE")).toBe("roleId");
    expect(champRefuse("ACCES_REFUSE")).toBeUndefined();
    expect(champRefuse(undefined)).toBeUndefined();
  });
});
