import { describe, expect, it } from "vitest";

import { ROUTES } from "@/lib/routes";

import { dateUtc, decoderEtape, encoderEtape, etapeDepuisReponse, pageEtape } from "./etape";
import type { ConnexionReponse } from "./types";

const ETAPE_CODE: ConnexionReponse = {
  statut: "ETAPE_REQUISE",
  etape: "CODE_TOTP",
  jetonEtape: "etape-1",
  jetonEtapeExpireDans: 300,
  identite: {
    prenom: "Awa",
    nom: "Fictive",
    email: "awa.fictive@exemple.cm",
    sigleEcole: "ECO",
    nomEcole: "École d'exemple",
  },
  tentativesRestantes: 3,
};

describe("etapeDepuisReponse", () => {
  it("garde le jeton, l'étape, le parcours et l'identité vérifiée", () => {
    // Étant donné une réponse ETAPE_REQUISE / Quand on la lit / Alors l'étape est complète
    expect(etapeDepuisReponse(ETAPE_CODE, "connexion")).toEqual({
      etape: "CODE_TOTP",
      jetonEtape: "etape-1",
      parcours: "connexion",
      titulaire: {
        prenom: "Awa",
        nom: "Fictive",
        email: "awa.fictive@exemple.cm",
        ecole: { code: "ECO", nom: "École d'exemple" },
      },
      tentativesRestantes: 3,
    });
  });

  it.each([
    ["une session ouverte", { statut: "SESSION_OUVERTE" } as ConnexionReponse],
    ["une étape inconnue", { ...ETAPE_CODE, etape: "AUTRE" } as unknown as ConnexionReponse],
    ["une étape sans jeton", { ...ETAPE_CODE, jetonEtape: undefined }],
  ])("ignore %s", (_cas, reponse) => {
    expect(etapeDepuisReponse(reponse, "connexion")).toBeUndefined();
  });
});

describe("encoderEtape et decoderEtape", () => {
  it("relisent à l'identique l'étape gardée dans le cookie", () => {
    // Étant donné une étape d'activation
    const etape = etapeDepuisReponse({ ...ETAPE_CODE, etape: "ENROLEMENT_TOTP" }, "activation")!;
    // Quand elle passe par le cookie / Alors elle revient intacte
    expect(decoderEtape(encoderEtape(etape))).toEqual(etape);
  });

  it.each([
    ["absente", undefined],
    ["illisible", "pas-du-json"],
    ["sans jeton", Buffer.from(JSON.stringify({ etape: "CODE_TOTP" })).toString("base64url")],
  ])("refuse une valeur %s", (_cas, valeur) => {
    expect(decoderEtape(valeur)).toBeUndefined();
  });
});

describe("pageEtape", () => {
  it.each([
    ["CODE_TOTP", ROUTES.codeConnexion],
    ["CODE_EMAIL", ROUTES.codeConnexion],
    ["CHANGEMENT_MOT_DE_PASSE", ROUTES.changerMotDePasse],
    ["ENROLEMENT_TOTP", ROUTES.enrolement],
  ] as const)("mène l'étape %s à sa page en gardant la page demandée", (etape, page) => {
    expect(pageEtape(etape, "/deliberations?annee=2")).toBe(
      `${page}?suite=%2Fdeliberations%3Fannee%3D2`,
    );
  });
});

describe("dateUtc", () => {
  it("lit en UTC une date de l'API sans fuseau", () => {
    expect(dateUtc("2026-12-07T10:15:30.123")).toBe("2026-12-07T10:15:30.123Z");
  });

  it("garde une date qui porte déjà son fuseau", () => {
    expect(dateUtc("2026-12-07T10:15:30+01:00")).toBe("2026-12-07T10:15:30+01:00");
  });

  it.each([undefined, "", "demain", 12])("ignore %j", (valeur) => {
    expect(dateUtc(valeur)).toBeUndefined();
  });
});
