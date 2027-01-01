import { describe, expect, it } from "vitest";

import {
  COOKIE_ACCES,
  COOKIE_RENOUVELLEMENT,
  COOKIE_ETAPE,
  cookiesDeSession,
  cookiesEffaces,
  estJetonsSession,
  jetonRenouvellementDepuis,
  jetonsDepuisReponse,
  MARGE_EXPIRATION_S,
  remplacerCookies,
} from "./cookies";

describe("cookiesDeSession", () => {
  const reglages = { basePath: "/app", secure: false, dureeRenouvellement: 28_800 };

  it("fait expirer le cookie d'accès avant le jeton (15 min moins la marge)", () => {
    const [acces, renouvellement] = cookiesDeSession(
      { jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 },
      reglages,
    );
    expect(acces).toMatchObject({ name: COOKIE_ACCES, value: "a" });
    expect(acces!.options.maxAge).toBe(900 - MARGE_EXPIRATION_S);
    expect(renouvellement).toMatchObject({ name: COOKIE_RENOUVELLEMENT, value: "r" });
    expect(renouvellement!.options.maxAge).toBe(28_800);
  });

  it("limite les cookies au client web et les rend illisibles par le JavaScript", () => {
    const [acces] = cookiesDeSession(
      { jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 },
      reglages,
    );
    expect(acces!.options).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/app" });
  });

  it("partage le seul jeton de renouvellement sur le domaine (décision 0053 de l'API)", () => {
    const [acces, renouvellement] = cookiesDeSession(
      { jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 },
      { ...reglages, domaine: "delibera.space" },
    );
    expect(acces!.options.domain).toBeUndefined();
    expect(renouvellement!.options.domain).toBe("delibera.space");
  });
});

describe("cookiesEffaces", () => {
  it("efface le renouvellement avec le domaine qui l'a posé", () => {
    const effaces = cookiesEffaces("/app", "delibera.space");
    expect(effaces.map((c) => c.name)).toEqual([COOKIE_ACCES, COOKIE_RENOUVELLEMENT, COOKIE_ETAPE]);
    expect(effaces.every((c) => c.options.maxAge === 0 && c.options.path === "/app")).toBe(true);
    expect(effaces.find((c) => c.name === COOKIE_RENOUVELLEMENT)?.options.domain).toBe(
      "delibera.space",
    );
    expect(effaces.find((c) => c.name === COOKIE_ACCES)?.options.domain).toBeUndefined();
    expect(
      cookiesEffaces("", undefined).every((c) => c.options.path === "/" && !c.options.domain),
    ).toBe(true);
  });
});

describe("estJetonsSession", () => {
  it("accepte une réponse complète", () => {
    expect(estJetonsSession({ jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 })).toBe(
      true,
    );
  });

  it.each([
    null,
    {},
    { jetonAcces: "", jetonRenouvellement: "r", expireDans: 900 },
    { jetonAcces: "a", jetonRenouvellement: "r", expireDans: 0 },
    { jetonAcces: "a", expireDans: 900 },
  ])("refuse %j", (valeur) => {
    expect(estJetonsSession(valeur)).toBe(false);
  });
});

describe("jetonRenouvellementDepuis", () => {
  it("lit la valeur et la durée du cookie posé par l'API", () => {
    // Étant donné la réponse d'une connexion réussie
    const enTetes = [
      "autre=1; Path=/",
      "delibera_renouvellement=r-1; Path=/api/v1/auth; Max-Age=43200; HttpOnly; Secure; SameSite=Strict",
    ];
    // Quand on lit Set-Cookie / Alors on obtient le jeton et la fin de session
    expect(jetonRenouvellementDepuis(enTetes)).toEqual({ valeur: "r-1", maxAge: 43200 });
  });

  it("ignore un cookie vidé (déconnexion) ou absent", () => {
    expect(
      jetonRenouvellementDepuis(["delibera_renouvellement=; Path=/api/v1/auth; Max-Age=0"]),
    ).toBeUndefined();
    expect(jetonRenouvellementDepuis([])).toBeUndefined();
  });
});

describe("jetonsDepuisReponse", () => {
  const cookieApi = ["delibera_renouvellement=r-1; Path=/api/v1/auth; Max-Age=600"];

  it("assemble le jeton d'accès du corps et le jeton de renouvellement du cookie", () => {
    expect(jetonsDepuisReponse({ jetonAcces: "a", expireDans: 900 }, cookieApi)).toEqual({
      jetonAcces: "a",
      expireDans: 900,
      jetonRenouvellement: "r-1",
      dureeRenouvellement: 600,
    });
  });

  it("refuse une réponse sans cookie ou sans jeton d'accès", () => {
    expect(jetonsDepuisReponse({ jetonAcces: "a", expireDans: 900 }, [])).toBeUndefined();
    expect(jetonsDepuisReponse({ expireDans: 900 }, cookieApi)).toBeUndefined();
  });

  it("ne laisse pas le cookie survivre à la session fixée par l'API", () => {
    // Étant donné une session qui se termine dans 10 min selon l'API
    const jetons = jetonsDepuisReponse({ jetonAcces: "a", expireDans: 900 }, cookieApi)!;
    // Quand on pose les cookies / Alors le cookie de renouvellement expire avec elle
    const [, renouvellement] = cookiesDeSession(jetons, {
      basePath: "/app",
      secure: false,
      dureeRenouvellement: 28_800,
    });
    expect(renouvellement!.options.maxAge).toBe(600);
  });
});

describe("remplacerCookies", () => {
  it("remplace les jetons et garde les autres cookies", () => {
    const entete = remplacerCookies(
      [
        { name: "autre", value: "1" },
        { name: COOKIE_ACCES, value: "ancien" },
      ],
      { [COOKIE_ACCES]: "neuf", [COOKIE_RENOUVELLEMENT]: "r2" },
    );
    expect(entete).toBe(`autre=1; ${COOKIE_ACCES}=neuf; ${COOKIE_RENOUVELLEMENT}=r2`);
  });
});
