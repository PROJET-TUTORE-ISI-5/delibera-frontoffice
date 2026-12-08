import { describe, expect, it } from "vitest";

import {
  champsModifies,
  schemaModificationEcole,
  schemaNouvelleEcole,
  schemaReglagesEcole,
  schemaSuspension,
  versDonneesNouvelleEcole,
  type ValeursNouvelleEcole,
} from "./schemas";

const ECOLE: ValeursNouvelleEcole = {
  code: "eco-1",
  nom: "École d’exemple",
  sigle: "ECO",
  fuseauHoraire: "Africa/Douala",
  doubleAuthentification: true,
  administrateur: { prenom: "Awa", nom: "Fictive", email: " Admin@Eco.Exemple.Test " },
};

function champsEnErreur(valeurs: unknown) {
  const resultat = schemaNouvelleEcole.safeParse(valeurs);
  return (resultat.error?.issues ?? []).map((i) => i.path.join("."));
}

describe("schemaNouvelleEcole", () => {
  it("applique les contraintes de l'API au code et au sigle", () => {
    expect(champsEnErreur({ ...ECOLE, code: "E", sigle: "S" })).toEqual(["code", "sigle"]);
    expect(champsEnErreur({ ...ECOLE, code: "ÉCOLE", sigle: "S".repeat(13) })).toEqual([
      "code",
      "sigle",
    ]);
  });

  it("valide l'administrateur avec des chemins de champs imbriqués", () => {
    expect(
      champsEnErreur({
        ...ECOLE,
        administrateur: { prenom: "", nom: "N", email: "pas-une-adresse" },
      }),
    ).toEqual(["administrateur.prenom", "administrateur.email"]);
  });

  it("met le code en majuscules et l'adresse en minuscules dans le corps de la requête", () => {
    expect(versDonneesNouvelleEcole(schemaNouvelleEcole.parse(ECOLE))).toEqual({
      ...ECOLE,
      code: "ECO-1",
      administrateur: { prenom: "Awa", nom: "Fictive", email: "admin@eco.exemple.test" },
    });
  });
});

describe("schemaSuspension", () => {
  it("exige un motif non vide de 500 caractères au plus", () => {
    expect(schemaSuspension.safeParse({ motif: "   " }).success).toBe(false);
    expect(schemaSuspension.safeParse({ motif: "M".repeat(501) }).success).toBe(false);
    expect(schemaSuspension.parse({ motif: " Contrat échu " })).toEqual({ motif: "Contrat échu" });
  });
});

describe("schemaModificationEcole", () => {
  it("ne transmet ni le code ni le sigle, que la console ne modifie pas", () => {
    expect(
      schemaModificationEcole.parse({
        nom: " École d’exemple ",
        fuseauHoraire: "Africa/Douala",
        doubleAuthentification: true,
        code: "AUTRE",
        sigle: "AUT",
      }),
    ).toEqual({
      nom: "École d’exemple",
      fuseauHoraire: "Africa/Douala",
      doubleAuthentification: true,
    });
  });
});

describe("schemaReglagesEcole", () => {
  it("applique au nom, au sigle et au fuseau les contraintes de ParametrerEcoleRequete", () => {
    const resultat = schemaReglagesEcole.safeParse({
      nom: "   ",
      sigle: "S",
      fuseauHoraire: "",
      doubleAuthentification: false,
    });
    expect(resultat.error?.issues.map((i) => i.path.join("."))).toEqual([
      "nom",
      "sigle",
      "fuseauHoraire",
    ]);
  });

  it("accepte un corps partiel, comme le PATCH de l'API", () => {
    expect(schemaReglagesEcole.partial().parse({ sigle: " ISF " })).toEqual({ sigle: "ISF" });
  });
});

describe("champsModifies", () => {
  const avant = { nom: "École d’exemple", sigle: "ECO", doubleAuthentification: false };

  it("ne garde que les champs qui changent", () => {
    expect(
      champsModifies(avant, { nom: "École d’exemple", sigle: "EDX", doubleAuthentification: true }),
    ).toEqual({ sigle: "EDX", doubleAuthentification: true });
  });

  it("renvoie un corps vide quand rien ne change", () => {
    expect(champsModifies(avant, { ...avant })).toEqual({});
  });
});
