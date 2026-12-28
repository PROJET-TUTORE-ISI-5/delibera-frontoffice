import { describe, expect, it } from "vitest";

import {
  codeDuRole,
  compterParStatut,
  filtrerComptes,
  FILTRES_VIDES,
  libelleDerniereConnexion as derniereConnexion,
  libellePerimetre as perimetre,
  libellePeriode as periode,
  peutDesactiver,
  peutRetirer,
  varianteRole,
  versPerimetres,
} from "./libelles";
import type { Cycle, Niveau } from "@/modules/referentiel/types";

import { formatage, traducteur } from "@/test/langue";

import type { Affectation, CompteResume } from "./types";

const t = traducteur();
const f = formatage();
const libellePerimetre = (a: Parameters<typeof perimetre>[1]) => perimetre(t, a);
const libellePeriode = (a: Parameters<typeof periode>[2], fuseau?: string) =>
  periode(t, f, a, fuseau);
const libelleDerniereConnexion = (
  iso: string | null | undefined,
  maintenant: Date,
  fuseau?: string,
) => derniereConnexion(t, f, iso, maintenant, fuseau);

const FUSEAU = "Africa/Douala";

function affectation(partiel: Partial<Affectation> = {}): Affectation {
  return {
    id: 1,
    roleId: 2,
    roleCode: "GESTIONNAIRE",
    roleLibelle: "Gestionnaire académique",
    typePerimetre: "ECOLE",
    perimetreId: null,
    perimetreLibelle: "École d'exemple",
    dateDebut: "2025-09-01",
    dateFin: null,
    valide: true,
    ...partiel,
  };
}

function compte(partiel: Partial<CompteResume> = {}): CompteResume {
  return {
    id: 1,
    prenom: "Awa",
    nom: "Fictive",
    email: "a.fictive@exemple.test",
    statut: "ACTIF",
    derniereConnexion: null,
    roles: ["Gestionnaire académique"],
    ...partiel,
  };
}

describe("libelleDerniereConnexion", () => {
  // 5 décembre 2026, 10 h à Douala (UTC+1).
  const maintenant = new Date("2026-12-05T09:00:00Z");

  it("dit « Aujourd’hui » pour une connexion du jour, à l'heure de l'école", () => {
    expect(libelleDerniereConnexion("2026-12-05T07:12:00Z", maintenant, FUSEAU)).toBe(
      "Aujourd’hui, 08:12",
    );
  });

  it("dit « Hier » pour la veille", () => {
    expect(libelleDerniereConnexion("2026-12-04T16:30:00Z", maintenant, FUSEAU)).toBe(
      "Hier, 17:30",
    );
  });

  it("donne la date pour une connexion plus ancienne", () => {
    expect(libelleDerniereConnexion("2026-11-24T15:02:00Z", maintenant, FUSEAU)).toBe(
      "24/11/2026, 16:02",
    );
  });

  it("signale un compte qui ne s'est jamais connecté", () => {
    expect(libelleDerniereConnexion(null, maintenant, FUSEAU)).toBe("Jamais connecté");
  });
});

describe("libellés des rôles", () => {
  it("colore l'administrateur en violet, l'auditeur en gris et les autres en bleu", () => {
    expect(varianteRole("ADMIN_ECOLE")).toBe("violet");
    expect(varianteRole("AUDITEUR")).toBe("neutral");
    expect(varianteRole("GESTIONNAIRE")).toBe("blue");
  });

  it("retrouve le code d'un rôle d'après son libellé, pour la couleur du badge de la liste", () => {
    const roles = [{ code: "AUDITEUR", libelle: "Auditeur" }];
    expect(codeDuRole("Auditeur", roles)).toBe("AUDITEUR");
    expect(varianteRole(codeDuRole("Rôle inconnu", roles))).toBe("blue");
  });

  it("présente le périmètre et la période", () => {
    expect(libellePerimetre(affectation())).toBe("Toute l’école");
    expect(
      libellePerimetre(
        affectation({ typePerimetre: "NIVEAU", perimetreId: 13, perimetreLibelle: "Ing 3 · ING" }),
      ),
    ).toBe("Ing 3 · ING");
    // L'API renvoie null quand le cycle ou le niveau n'existe plus.
    expect(
      libellePerimetre(
        affectation({ typePerimetre: "CYCLE", perimetreId: 4, perimetreLibelle: null }),
      ),
    ).toBe("Un cycle supprimé");
    expect(libellePeriode(affectation(), FUSEAU)).toBe("Depuis le 01/09/2025");
    expect(libellePeriode(affectation({ dateFin: "2027-08-31" }), FUSEAU)).toBe(
      "Du 01/09/2025 au 31/08/2027",
    );
  });
});

describe("compterParStatut", () => {
  it("compte les comptes de chaque statut, y compris ceux à zéro", () => {
    const comptes = [compte(), compte({ id: 2 }), compte({ id: 3, statut: "VERROUILLE" })];
    expect(compterParStatut(comptes)).toEqual({
      ACTIF: 2,
      EN_ATTENTE_ACTIVATION: 0,
      VERROUILLE: 1,
      DESACTIVE: 0,
      INVITATION_ENVOYEE: 0,
    });
  });
});

describe("filtrerComptes", () => {
  const comptes = [
    compte({
      id: 1,
      prenom: "Hervé",
      nom: "Talla",
      email: "h.talla@exemple.test",
      statut: "DESACTIVE",
    }),
    compte({
      id: 2,
      prenom: "Joseph",
      nom: "Nana",
      email: "j.nana@exemple.test",
      statut: "EN_ATTENTE_ACTIVATION",
      roles: ["Gestionnaire académique", "Auditeur"],
    }),
  ];

  it("garde tout sans filtre", () => {
    expect(filtrerComptes(comptes, FILTRES_VIDES)).toHaveLength(2);
  });

  it("cherche dans le nom sans tenir compte des accents ni de la casse", () => {
    const resultat = filtrerComptes(comptes, { ...FILTRES_VIDES, recherche: "herve" });
    expect(resultat.map((c) => c.id)).toEqual([1]);
  });

  it("filtre par statut et par rôle valable aujourd'hui (libellé)", () => {
    expect(
      filtrerComptes(comptes, { ...FILTRES_VIDES, statut: "DESACTIVE" }).map((c) => c.id),
    ).toEqual([1]);
    expect(
      filtrerComptes(comptes, { ...FILTRES_VIDES, role: "Auditeur" }).map((c) => c.id),
    ).toEqual([2]);
  });
});

describe("peutDesactiver", () => {
  it("interdit de désactiver son propre compte ou un compte déjà désactivé", () => {
    expect(peutDesactiver({ id: 4, statut: "ACTIF" }, 4)).toBe(false);
    expect(peutDesactiver({ id: 5, statut: "DESACTIVE" }, 4)).toBe(false);
    expect(peutDesactiver({ id: 5, statut: "VERROUILLE" }, 4)).toBe(true);
  });

  it("ne désactive pas une invitation en attente : elle se retire", () => {
    expect(peutDesactiver({ id: 5, statut: "INVITATION_ENVOYEE" }, 4)).toBe(false);
  });
});

describe("peutRetirer", () => {
  it("retire de l'école un compte partagé avec une autre école, jamais soi-même", () => {
    expect(peutRetirer({ id: 5, statut: "ACTIF", partage: true }, 4)).toBe(true);
    expect(peutRetirer({ id: 4, statut: "ACTIF", partage: true }, 4)).toBe(false);
    expect(peutRetirer({ id: 5, statut: "ACTIF", partage: false }, 4)).toBe(false);
    expect(peutRetirer({ id: 5, statut: "ACTIF" }, 4)).toBe(false);
    expect(peutRetirer({ id: 5, statut: "INVITATION_ENVOYEE", partage: true }, 4)).toBe(false);
  });
});

describe("versPerimetres", () => {
  const cycles: Cycle[] = [
    { id: 2, code: "LIC", libelle: "Licence" },
    { id: 3, code: "MAS", libelle: "Master" },
  ];
  const niveau = (id: number, code: string, numero: number, cycle: Cycle): Niveau => ({
    id,
    code,
    numero,
    libelle: code,
    diplomant: false,
    cycleId: cycle.id,
    cycleCode: cycle.code,
    cycleLibelle: cycle.libelle,
    niveauSuivantId: null,
    niveauSuivantCode: null,
  });
  const [licence, master] = cycles as [Cycle, Cycle];

  it("donne les cycles puis les niveaux, nommés « niveau · cycle » comme les affectations", () => {
    expect(versPerimetres(cycles, [niveau(21, "L1", 1, licence)])).toEqual([
      { id: 2, type: "CYCLE", libelle: "Licence" },
      { id: 3, type: "CYCLE", libelle: "Master" },
      { id: 21, type: "NIVEAU", libelle: "L1 · Licence" },
    ]);
  });

  it("regroupe les niveaux par cycle, dans l'ordre des cycles, puis par numéro", () => {
    // GET /niveaux trie par numéro, tous cycles confondus.
    const niveaux = [
      niveau(31, "M1", 1, master),
      niveau(21, "L1", 1, licence),
      niveau(32, "M2", 2, master),
      niveau(22, "L2", 2, licence),
    ];
    const ids = versPerimetres(cycles, niveaux)
      .filter((p) => p.type === "NIVEAU")
      .map((p) => p.id);
    expect(ids).toEqual([21, 22, 31, 32]);
  });

  it("garde un niveau dont le cycle n'est pas dans la liste, en dernier", () => {
    const inconnu = { id: 9, code: "X", libelle: "Autre" };
    const perimetres = versPerimetres(cycles, [
      niveau(91, "X1", 1, inconnu),
      niveau(21, "L1", 1, licence),
    ]);
    expect(perimetres.map((p) => p.id)).toEqual([2, 3, 21, 91]);
  });

  it("renvoie une liste vide pour une école sans structure", () => {
    expect(versPerimetres([], [])).toEqual([]);
  });
});
