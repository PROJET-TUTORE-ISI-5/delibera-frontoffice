import { describe, expect, it } from "vitest";

import { elementActif, hrefsVisibles, type UtilisateurNavigation } from "./navigation";
import { ROUTES } from "./routes";

const ECOLE = { id: 1, code: "ECO", nom: "École d’exemple" };

const gestionnaire: UtilisateurNavigation = {
  ecole: ECOLE,
  permissions: [
    "REGLE_GERER",
    "DONNEES_IMPORTER",
    "PREDELIB_LANCER",
    "RATTRAPAGE_SAISIR",
    "DOSSIER_CONSULTER",
    "PV_GENERER",
    "RECLAMATION_TRAITER",
    "STATS_CONSULTER",
  ],
  jurys: [],
};

describe("hrefsVisibles", () => {
  it("montre au gestionnaire académique ses espaces, sans l'administration", () => {
    // Étant donné un gestionnaire (rôle prédéfini, cahier d'analyse §3.5)
    // Quand on calcule son menu
    const hrefs = hrefsVisibles(gestionnaire);
    // Alors
    expect(hrefs).toEqual(
      expect.arrayContaining([
        ROUTES.accueil,
        ROUTES.deliberations,
        ROUTES.importation,
        ROUTES.regles,
        ROUTES.statistiques,
      ]),
    );
    expect(hrefs).not.toContain(ROUTES.utilisateurs);
    expect(hrefs).not.toContain(ROUTES.audit);
    expect(hrefs).not.toContain(ROUTES.ecoles);
  });

  it("cache les délibérations à l'administrateur de la plateforme, pas ses autres espaces", () => {
    // Étant donné un compte sans école dont le rôle porte aussi des permissions académiques
    const plateforme: UtilisateurNavigation = {
      permissions: ["ECOLE_GERER", "AUDIT_CONSULTER", "DOSSIER_CONSULTER", "STATS_CONSULTER"],
      jurys: [],
    };
    const hrefs = hrefsVisibles(plateforme);
    // Alors « Délibérations » n'est pas au menu (l'API les refuse), le reste oui
    expect(hrefs).not.toContain(ROUTES.deliberations);
    expect(hrefs).toEqual(
      expect.arrayContaining([ROUTES.statistiques, ROUTES.audit, ROUTES.plateforme, ROUTES.ecoles]),
    );
  });

  it("ouvre les règles de passage en lecture avec DOSSIER_CONSULTER (M4)", () => {
    const lecteur: UtilisateurNavigation = {
      ecole: ECOLE,
      permissions: ["DOSSIER_CONSULTER"],
      jurys: [],
    };
    expect(hrefsVisibles(lecteur)).toContain(ROUTES.regles);
    expect(hrefsVisibles(lecteur)).not.toContain(ROUTES.parametres);
  });

  it("montre les délibérations à un membre de jury sans rôle (droits de jury, CU17)", () => {
    const membre: UtilisateurNavigation = {
      ecole: ECOLE,
      permissions: [],
      jurys: [{ deliberationId: 4, qualite: "MEMBRE" }],
    };
    expect(hrefsVisibles(membre)).toEqual([
      ROUTES.accueil,
      ROUTES.deliberations,
      ROUTES.deliberationsPrecedentes,
    ]);
  });

  it("ne montre que la console à l'administrateur de la plateforme (BNF13)", () => {
    // Étant donné un compte sans école, avec ECOLE_GERER
    const plateforme: UtilisateurNavigation = { permissions: ["ECOLE_GERER"], jurys: [] };
    // Quand on calcule son menu
    const hrefs = hrefsVisibles(plateforme);
    // Alors seuls le tableau de bord de la console et les écoles clientes y figurent
    expect(hrefs).toEqual([ROUTES.plateforme, ROUTES.ecoles]);
  });

  it("ajoute le journal d'audit de la plateforme quand l'API accorde AUDIT_CONSULTER", () => {
    // Étant donné l'administrateur de la plateforme avec AUDIT_CONSULTER (V11 de l'API)
    const plateforme: UtilisateurNavigation = {
      permissions: ["ECOLE_GERER", "AUDIT_CONSULTER"],
      jurys: [],
    };
    // Alors le journal s'ajoute à la console, sans aucun espace académique
    expect(hrefsVisibles(plateforme)).toEqual([ROUTES.audit, ROUTES.plateforme, ROUTES.ecoles]);
  });

  it("garde l'accueil de l'école à un compte d'école, même avec la console (session fictive)", () => {
    const fictif: UtilisateurNavigation = { ecole: ECOLE, permissions: ["ECOLE_GERER"], jurys: [] };
    expect(hrefsVisibles(fictif)).toEqual([ROUTES.accueil, ROUTES.plateforme, ROUTES.ecoles]);
  });
});

describe("elementActif", () => {
  const hrefs = [ROUTES.accueil, ROUTES.deliberations, ROUTES.importation];

  it("retient l'entrée la plus précise pour une sous-page", () => {
    expect(elementActif("/deliberations/12/dossiers/3", hrefs)).toBe(ROUTES.deliberations);
  });

  it("n'active l'accueil que sur l'accueil", () => {
    expect(elementActif("/", hrefs)).toBe(ROUTES.accueil);
    expect(elementActif("/inconnu", hrefs)).toBeUndefined();
  });
});
