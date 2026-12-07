import { describe, expect, it } from "vitest";

import {
  destinationApresGoogle,
  estRoutePublique,
  estRouteVisiteur,
  ROUTES,
  suiteSure,
  valeurParametre,
} from "./routes";

describe("suiteSure", () => {
  it("garde un chemin interne avec ses paramètres", () => {
    // Étant donné / Quand / Alors
    expect(suiteSure("/deliberations/12?etat=A_DELIBERER")).toBe(
      "/deliberations/12?etat=A_DELIBERER",
    );
  });

  it.each([
    ["absent", undefined],
    ["vide", ""],
    ["adresse d'un autre site", "https://exemple.org/piege"],
    ["chemin protocole-relatif", "//exemple.org"],
    ["barre oblique inverse", "/\\exemple.org"],
    ["relatif sans barre", "deliberations"],
  ])("renvoie l'accueil pour un retour %s", (_cas, suite) => {
    expect(suiteSure(suite)).toBe(ROUTES.accueil);
  });

  it("ne renvoie jamais vers une page publique après connexion", () => {
    expect(suiteSure("/connexion?suite=/audit")).toBe(ROUTES.accueil);
  });
});

describe("estRoutePublique", () => {
  it("reconnaît les pages sans session et leurs sous-pages", () => {
    expect(estRoutePublique("/connexion")).toBe(true);
    expect(estRoutePublique("/connexion/code")).toBe(true);
    expect(estRoutePublique("/activation")).toBe(true);
  });

  it("laisse accessibles sans session les étapes qui précèdent l'ouverture de la session", () => {
    expect(estRoutePublique(ROUTES.changerMotDePasse)).toBe(true);
    expect(estRoutePublique(ROUTES.enrolement)).toBe(true);
  });

  it("refuse les pages de travail et les préfixes trompeurs", () => {
    expect(estRoutePublique("/")).toBe(false);
    expect(estRoutePublique("/deliberations")).toBe(false);
    expect(estRoutePublique("/connexionpiege")).toBe(false);
    expect(estRoutePublique(ROUTES.vosAcces)).toBe(false);
  });
});

describe("valeurParametre", () => {
  it("rend la valeur, la première d'une liste, ou une chaîne vide", () => {
    expect(valeurParametre("/deliberations")).toBe("/deliberations");
    expect(valeurParametre(["a", "b"])).toBe("a");
    expect(valeurParametre(undefined)).toBe("");
    expect(valeurParametre([])).toBe("");
  });
});

describe("destinationApresGoogle", () => {
  it("autorise l'écran du code et la connexion après le retour de Google", () => {
    expect(destinationApresGoogle(ROUTES.codeConnexion)).toBe(ROUTES.codeConnexion);
    expect(destinationApresGoogle(ROUTES.connexion)).toBe(ROUTES.connexion);
  });

  it("garde une page de travail demandée", () => {
    expect(destinationApresGoogle("/deliberations/12")).toBe("/deliberations/12");
  });

  it("refuse une adresse d'un autre site", () => {
    expect(destinationApresGoogle("https://exemple.org")).toBe(ROUTES.accueil);
    expect(destinationApresGoogle(null)).toBe(ROUTES.accueil);
  });
});

describe("estRouteVisiteur", () => {
  it("reconnaît la couverture et la connexion, pas leurs sous-pages", () => {
    expect(estRouteVisiteur(ROUTES.bienvenue)).toBe(true);
    expect(estRouteVisiteur(ROUTES.connexion)).toBe(true);
    expect(estRouteVisiteur(ROUTES.codeConnexion)).toBe(false);
  });

  it("compte la couverture parmi les pages publiques", () => {
    expect(estRoutePublique(ROUTES.bienvenue)).toBe(true);
  });
});
