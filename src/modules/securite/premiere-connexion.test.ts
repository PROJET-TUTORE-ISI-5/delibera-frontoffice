import { describe, expect, it } from "vitest";

import { etapesPremiereConnexion, grouperCle } from "./premiere-connexion";

describe("etapesPremiereConnexion", () => {
  it("compte trois étapes quand l'école exige la double authentification", () => {
    expect(etapesPremiereConnexion(true).map((e) => e.title)).toEqual([
      "Mot de passe",
      "Vérification",
      "Vos accès",
    ]);
  });

  it("saute la vérification sinon", () => {
    expect(etapesPremiereConnexion(false).map((e) => e.title)).toEqual([
      "Mot de passe",
      "Vos accès",
    ]);
  });
});

describe("grouperCle", () => {
  it("regroupe la clé secrète par quatre caractères", () => {
    // Étant donné une clé avec des espaces parasites / Quand on la groupe / Alors elle est lisible
    expect(grouperCle("JBSWY3 DPEHPK3PXPA")).toBe("JBSW Y3DP EHPK 3PXP A");
  });
});
