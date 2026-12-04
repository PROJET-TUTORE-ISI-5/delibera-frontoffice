import { describe, expect, it } from "vitest";

import { fabriquerMoi } from "@/test/fixtures/moi";

import { initiales, libelleRole, titulaireDe } from "./types";

describe("libelleRole", () => {
  it("affiche le rôle de la première affectation", () => {
    expect(libelleRole(fabriquerMoi())).toBe("Gestionnaire académique");
  });

  it("présente un compte sans école comme administrateur de la plateforme", () => {
    expect(libelleRole(fabriquerMoi({ ecole: undefined }))).toBe("Administrateur de la plateforme");
  });

  it("présente un membre de jury sans rôle comme membre du jury", () => {
    const moi = fabriquerMoi({
      affectations: [],
      jurys: [{ deliberationId: 3, qualite: "MEMBRE" }],
    });
    expect(libelleRole(moi)).toBe("Membre du jury");
  });
});

describe("titulaireDe", () => {
  it("lit l'identité jointe à une réponse de l'API", () => {
    expect(
      titulaireDe({
        prenom: "Awa",
        nom: "Fictive",
        email: "awa.fictive@exemple.cm",
        ecole: { code: "ECO", nom: "École d'exemple" },
      }),
    ).toEqual({
      prenom: "Awa",
      nom: "Fictive",
      email: "awa.fictive@exemple.cm",
      ecole: { code: "ECO", nom: "École d'exemple" },
    });
  });

  it("ignore une extension incomplète", () => {
    expect(titulaireDe({ prenom: "Awa" })).toBeUndefined();
    expect(titulaireDe(null)).toBeUndefined();
  });

  it("garde l'identité sans école quand l'école est mal formée", () => {
    expect(
      titulaireDe({ prenom: "Awa", nom: "Fictive", ecole: { code: 1 } })?.ecole,
    ).toBeUndefined();
  });
});

describe("initiales", () => {
  it("prend la première lettre du prénom et du nom, en majuscules", () => {
    expect(initiales(" awa", "fictive ")).toBe("AF");
  });
});
