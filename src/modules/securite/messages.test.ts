import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import type { TraducteurLibre } from "@/i18n/cles";
import fr from "@/messages/fr.json";

import {
  messageCodeIncorrect as codeIncorrect,
  messageMotDePasseNonConforme as nonConforme,
} from "./messages";

const t = createTranslator({ locale: "fr", messages: fr }) as unknown as TraducteurLibre;
const messageMotDePasseNonConforme = (regles: unknown) => nonConforme(t, regles);
const messageCodeIncorrect = (tentatives: unknown) => codeIncorrect(t, tentatives);

describe("messageMotDePasseNonConforme", () => {
  it("cite les règles non respectées renvoyées par l'API", () => {
    // Étant donné un refus MOT_DE_PASSE_NON_CONFORME / Quand on compose le message / Alors il les cite
    expect(messageMotDePasseNonConforme(["MAJUSCULE", "CONTIENT_IDENTITE"])).toBe(
      "Mot de passe refusé : il manque une majuscule, il contient votre nom, votre prénom ou votre adresse e-mail.",
    );
  });

  it("reste général pour des règles inconnues ou absentes", () => {
    expect(messageMotDePasseNonConforme(["NOUVELLE_REGLE"])).toBe(
      "Ce mot de passe ne respecte pas toutes les règles.",
    );
    expect(messageMotDePasseNonConforme(undefined)).toBe(
      "Ce mot de passe ne respecte pas toutes les règles.",
    );
  });
});

describe("messageCodeIncorrect", () => {
  it("annonce le nombre de tentatives restantes", () => {
    // Étant donné une API qui indique 3 essais / Quand on compose le message / Alors il les cite
    expect(messageCodeIncorrect(3)).toBe(
      "Code incorrect ou expiré. Il vous reste 3 tentatives avant le verrouillage du compte (15 min).",
    );
  });

  it("accorde au singulier la dernière tentative", () => {
    expect(messageCodeIncorrect(1)).toContain("1 tentative avant");
  });

  it.each([
    ["absent", undefined],
    ["négatif", -1],
    ["décimal", 1.5],
    ["texte", "3"],
  ])("reste neutre quand le nombre est %s", (_cas, valeur) => {
    expect(messageCodeIncorrect(valeur)).toBe("Code incorrect ou expiré.");
  });
});
