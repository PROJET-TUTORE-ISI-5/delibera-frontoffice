import { describe, expect, it } from "vitest";

import { texte as traduire, traducteur } from "@/test/langue";

import {
  actionEcole,
  compterParStatut,
  derniereSuspension,
  detailComptes,
  ecolesParComptes,
  filtrerEcoles,
  formaterVolume,
  fuseauxHoraires,
  lignesConnexions,
  moisCourt,
  part,
  periodeMois,
  syntheseUtilisation,
} from "./libelles";
import type { Ecole, Historique, UtilisationEcole, UtilisationPlateforme } from "./types";

/** Les formats français séparent par des espaces insécables : on les ramène à des espaces. */
const texte = (valeur: string) => valeur.replace(/\s/g, " ");

function ecole(id: number, code: string, nom: string, statut: Ecole["statut"]): Ecole {
  return {
    id,
    code,
    nom,
    sigle: code,
    statut,
    dateAdhesion: "2026-09-01",
    fuseauHoraire: "Africa/Douala",
    doubleAuthentification: false,
  };
}

const ECOLES = [
  ecole(1, "ECO", "École d’exemple", "ACTIVE"),
  ecole(2, "ISF", "Institut supérieur fictif", "ACTIVE"),
  ecole(3, "EDT", "École de test", "SUSPENDUE"),
];

describe("filtrerEcoles", () => {
  it("filtre par statut", () => {
    expect(filtrerEcoles(ECOLES, "SUSPENDUE", "").map((e) => e.code)).toEqual(["EDT"]);
    expect(filtrerEcoles(ECOLES, "TOUTES", "")).toHaveLength(3);
  });

  it("cherche dans le code, le sigle et le nom, sans casse ni accents", () => {
    expect(filtrerEcoles(ECOLES, "TOUTES", "ecole").map((e) => e.code)).toEqual(["ECO", "EDT"]);
    expect(filtrerEcoles(ECOLES, "ACTIVE", "isf").map((e) => e.code)).toEqual(["ISF"]);
  });
});

describe("compterParStatut", () => {
  it("compte les écoles de chaque filtre", () => {
    expect(compterParStatut(ECOLES)).toEqual({ TOUTES: 3, ACTIVE: 2, SUSPENDUE: 1 });
  });
});

describe("detailComptes", () => {
  it("détaille les comptes par état, avec les accords", () => {
    expect(
      traduire(detailComptes({ actifs: 42, enAttenteActivation: 3, desactives: 1, total: 46 })),
    ).toBe("42 actifs, 3 en attente d’activation, 1 désactivé");
  });
});

describe("actionEcole et derniereSuspension", () => {
  it("donne un libellé lisible même à une action inconnue", () => {
    expect(actionEcole("ECOLE_SUSPENDUE").ton).toBe("warning");
    expect(traduire(actionEcole("ECOLE_SUSPENDUE").libelle)).toBe("École suspendue");
    expect(traduire(actionEcole("ACTION_FUTURE").libelle)).toBe("Action sur l’école");
    expect(traduire(actionEcole("ACTION_FUTURE").libelle, "en")).toBe("Action on the school");
  });

  it("retient la suspension la plus récente (l'historique va du plus récent au plus ancien)", () => {
    const historique: Historique[] = [
      { action: "ECOLE_MODIFIEE", date: "2026-11-03T09:00:00Z" },
      { action: "ECOLE_SUSPENDUE", date: "2026-10-01T09:00:00Z", motif: "Contrat échu" },
      { action: "ECOLE_REACTIVEE", date: "2026-09-15T09:00:00Z" },
      { action: "ECOLE_SUSPENDUE", date: "2026-09-01T09:00:00Z", motif: "Ancien motif" },
    ];
    expect(derniereSuspension(historique)?.motif).toBe("Contrat échu");
    expect(derniereSuspension([])).toBeUndefined();
  });
});

describe("mois du tableau de bord", () => {
  it("abrège un mois pour l'axe du graphique", () => {
    expect(moisCourt("2026-07")).toBe("Juil.");
    expect(moisCourt("2026-06")).toBe("Juin");
  });

  it("décrit la période couverte, avec l'année au début si elle change", () => {
    expect(periodeMois(["2026-02", "2026-03", "2026-07"])).toBe("février à juillet 2026");
    expect(periodeMois(["2025-12", "2026-05"])).toBe("décembre 2025 à mai 2026");
    expect(periodeMois(["2026-07"])).toBe("juillet 2026");
    expect(periodeMois([])).toBe("");
    expect(periodeMois(["2025-12", "2026-05"], "en", traducteur("en"))).toBe(
      "December 2025 to May 2026",
    );
    expect(moisCourt("2026-07", "en")).toBe("Jul");
  });
});

describe("formaterVolume et part", () => {
  it("affiche un volume en unités binaires, à la française", () => {
    expect(texte(formaterVolume(0))).toBe("0 o");
    expect(texte(formaterVolume(14 * 1024))).toBe("14 Ko");
    expect(texte(formaterVolume(1.5 * 1024 ** 3))).toBe("1,5 Go");
    expect(formaterVolume(1.5 * 1024 ** 3, "en")).toBe("1.5 GB");
  });

  it("donne une part en pourcentage, et un tiret sans total", () => {
    expect(texte(part(27, 58))).toBe("46,6 %");
    expect(part(27, 58, "en")).toBe("46.6%");
    expect(part(3, 0)).toBe("—");
  });
});

function utilisationEcole(
  id: number,
  code: string,
  statut: UtilisationEcole["statut"],
  total: number,
  deliberationsEnCours: number,
  connexionsParMois: number[],
): UtilisationEcole {
  return {
    id,
    code,
    nom: `École ${code}`,
    statut,
    comptes: { actifs: total, enAttenteActivation: 0, desactives: 0, total },
    deliberationsEnCours,
    connexionsParMois,
  };
}

const UTILISATION: UtilisationPlateforme = {
  ecolesParStatut: { ACTIVE: 2, SUSPENDUE: 1 },
  mois: ["2026-06", "2026-07"],
  ecoles: [
    utilisationEcole(1, "ECO", "ACTIVE", 27, 2, [40, 52]),
    utilisationEcole(2, "ISF", "ACTIVE", 31, 0, [12]),
    utilisationEcole(3, "EDT", "SUSPENDUE", 4, 1, [3, 0]),
  ],
  sourcesEnAttente: ["Délibérations (M7)", "Documents (M8)"],
};

describe("syntheseUtilisation", () => {
  it("reprend les statuts de l'API et additionne comptes et délibérations", () => {
    expect(syntheseUtilisation(UTILISATION)).toEqual({
      actives: 2,
      suspendues: 1,
      comptes: 62,
      comptesSuspendues: 4,
      deliberationsEnCours: 3,
    });
  });

  it("compte zéro pour un statut absent de la réponse", () => {
    const synthese = syntheseUtilisation({ ...UTILISATION, ecolesParStatut: {}, ecoles: [] });
    expect(synthese).toMatchObject({ actives: 0, suspendues: 0, comptes: 0 });
  });
});

describe("ecolesParComptes et lignesConnexions", () => {
  it("classe les écoles de la plus grande à la plus petite", () => {
    expect(ecolesParComptes(UTILISATION).map((e) => e.code)).toEqual(["ISF", "ECO", "EDT"]);
  });

  it("fait une ligne par mois et une colonne par école, 0 pour un mois manquant", () => {
    expect(lignesConnexions(UTILISATION)).toEqual([
      { mois: "Juin", "ecole-1": 40, "ecole-2": 12, "ecole-3": 3 },
      { mois: "Juil.", "ecole-1": 52, "ecole-2": 0, "ecole-3": 0 },
    ]);
  });
});

describe("fuseauxHoraires", () => {
  it("propose Africa/Douala en premier, sans doublon", () => {
    const fuseaux = fuseauxHoraires();
    expect(fuseaux[0]).toBe("Africa/Douala");
    expect(fuseaux.filter((f) => f === "Africa/Douala")).toHaveLength(1);
  });
});
