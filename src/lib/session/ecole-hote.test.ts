import { afterEach, describe, expect, it, vi } from "vitest";

import {
  adresseConsole,
  adresseGenerale,
  estAdresseConsole,
  porteeCookies,
  adresseSansEcole,
  alignerSurEcole,
  ecoleActive,
  oublierEcoles,
  codeEcoleDeLHote,
  domaineDesCookies,
  hoteDeLaRequete,
} from "./ecole-hote";

describe("adresse d'une école (décision 0053 de l'API)", () => {
  it("lit l'école dans le premier libellé de l'adresse, en majuscules", () => {
    expect(codeEcoleDeLHote("sji.delibera.space", "delibera.space")).toBe("SJI");
    expect(codeEcoleDeLHote("sji-dla.delibera.space", "delibera.space")).toBe("SJI-DLA");
  });

  it("ne voit aucune école à la racine, sur une adresse réservée ou sans domaine", () => {
    expect(codeEcoleDeLHote("delibera.space", "delibera.space")).toBeUndefined();
    for (const reserve of ["www", "api", "ui", "app", "admin", "mail"]) {
      expect(codeEcoleDeLHote(`${reserve}.delibera.space`, "delibera.space")).toBeUndefined();
    }
    expect(codeEcoleDeLHote("a.b.delibera.space", "delibera.space")).toBeUndefined();
    expect(codeEcoleDeLHote("-sji.delibera.space", "delibera.space")).toBeUndefined();
    expect(codeEcoleDeLHote("sji.delibera.space", "")).toBeUndefined();
    expect(codeEcoleDeLHote("15.188.107.127", "delibera.space")).toBeUndefined();
    expect(codeEcoleDeLHote("sji.evil-delibera.space", "delibera.space")).toBeUndefined();
  });

  it("partage les cookies sur le domaine seulement quand la requête y arrive", () => {
    expect(domaineDesCookies("sji.delibera.space", "delibera.space")).toBe("delibera.space");
    expect(domaineDesCookies("delibera.space", "delibera.space")).toBe("delibera.space");
    expect(domaineDesCookies("15.188.107.127", "delibera.space")).toBeUndefined();
    expect(domaineDesCookies("sji.delibera.space", "")).toBeUndefined();
  });

  it("lit le nom d'hôte derrière Nginx, sans port", () => {
    expect(
      hoteDeLaRequete(new Headers({ "x-forwarded-host": "SJI.delibera.space", host: "127.0.0.1" })),
    ).toBe("sji.delibera.space");
    expect(hoteDeLaRequete(new Headers({ host: "localhost:3000" }))).toBe("localhost");
  });

  it("donne l'adresse générale sous le chemin du client", () => {
    expect(adresseGenerale("https", "delibera.space", "")).toBe("https://delibera.space/");
    expect(adresseGenerale("https:", "delibera.space", "/app")).toBe("https://delibera.space/app/");
  });
});

describe("alignement de la session sur l'école de l'adresse", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  function api(moi: unknown, changement?: Response) {
    const appels: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = vi.fn(async (url: string, init?: RequestInit) => {
      appels.push({ url, init });
      if (url.endsWith("/api/v1/moi")) return Response.json(moi);
      return changement ?? Response.json({ jetonAcces: "sji", expireDans: 900 });
    }) as unknown as typeof fetch;
    return appels;
  }

  it("garde le jeton qui porte déjà l'école de l'adresse", async () => {
    const appels = api({ ecole: { id: 1, code: "SJI" }, autresEcoles: [] });
    expect(await alignerSurEcole("http://api", "jeton", "SJI", 1000)).toEqual({
      statut: "inchange",
    });
    expect(appels).toHaveLength(1);
    expect(new Headers(appels[0]?.init?.headers).get("authorization")).toBe("Bearer jeton");
  });

  it("change d'école quand le compte y est rattaché", async () => {
    const appels = api({ ecole: { id: 1, code: "SJM" }, autresEcoles: [{ id: 7, code: "sji" }] });
    expect(await alignerSurEcole("http://api", "jeton", "SJI", 1000)).toEqual({
      statut: "change",
      jetonAcces: "sji",
      expireDans: 900,
    });
    expect(appels[1]?.url).toBe("http://api/api/v1/moi/ecole-active");
    expect(appels[1]?.init?.body).toBe(JSON.stringify({ ecoleId: 7 }));
  });

  it("refuse un compte sans accès à cette école, plateforme comprise", async () => {
    api({ ecole: { id: 1, code: "SJM" }, autresEcoles: [] });
    expect((await alignerSurEcole("http://api", "j", "SJI", 1000)).statut).toBe("inaccessible");
    api({ ecole: null, autresEcoles: [] });
    expect((await alignerSurEcole("http://api", "j", "SJI", 1000)).statut).toBe("inaccessible");
  });

  it("laisse l'API juger si elle ne répond pas", async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error("injoignable");
    }) as unknown as typeof fetch;
    expect((await alignerSurEcole("http://api", "j", "SJI", 1000)).statut).toBe("inchange");
  });
});

describe("adresse sans école active : renvoi vers l'adresse générale", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
    oublierEcoles();
  });

  function vitrine(statuts: Record<string, number>) {
    const appels: string[] = [];
    globalThis.fetch = vi.fn(async (url: string) => {
      appels.push(url);
      const code = url.split("/").pop() ?? "";
      const statut = statuts[code] ?? 404;
      return statut === 200 ? Response.json({ code }) : new Response(null, { status: statut });
    }) as unknown as typeof fetch;
    return appels;
  }

  it("renvoie un nom impossible ou réservé sans interroger l'API", async () => {
    const appels = vitrine({});
    for (const nom of ["n_importe_quoi", "app", "mail", "a.b"]) {
      expect(
        await adresseSansEcole(`${nom}.delibera.space`, "delibera.space", "http://api", 1000),
      ).toBe(true);
    }
    expect(appels).toHaveLength(0);
  });

  it("renvoie un code inconnu ou suspendu, garde une école active", async () => {
    vitrine({ SJI: 200 });
    expect(await adresseSansEcole("xyz.delibera.space", "delibera.space", "http://api", 1000)).toBe(
      true,
    );
    expect(await adresseSansEcole("sji.delibera.space", "delibera.space", "http://api", 1000)).toBe(
      false,
    );
  });

  it("laisse l'adresse générale, l'IP et un site sans domaine", async () => {
    const appels = vitrine({});
    expect(await adresseSansEcole("delibera.space", "delibera.space", "http://api", 1000)).toBe(
      false,
    );
    // La console de la plateforme (décision 0054 de l'API) n'est pas une école, mais elle est servie
    expect(
      await adresseSansEcole("admin.delibera.space", "delibera.space", "http://api", 1000),
    ).toBe(false);
    expect(await adresseSansEcole("15.188.107.127", "delibera.space", "http://api", 1000)).toBe(
      false,
    );
    expect(await adresseSansEcole("xyz.delibera.space", "", "http://api", 1000)).toBe(false);
    expect(appels).toHaveLength(0);
  });

  it("laisse passer si l'API ne répond pas, sans garder ce résultat", async () => {
    vitrine({ SJI: 503 });
    expect(await adresseSansEcole("sji.delibera.space", "delibera.space", "http://api", 1000)).toBe(
      false,
    );
    vitrine({ SJI: 200 });
    expect(await ecoleActive("http://api", "SJI", 1000)).toBe(true);
  });

  it("garde la réponse en mémoire : 5 min pour une école active, 1 min pour un code inconnu", async () => {
    const appels = vitrine({ SJI: 200 });
    const t0 = 1_000_000;
    await ecoleActive("http://api", "SJI", 1000, t0);
    await ecoleActive("http://api", "SJI", 1000, t0 + 4 * 60_000);
    expect(appels).toHaveLength(1);
    await ecoleActive("http://api", "SJI", 1000, t0 + 6 * 60_000);
    expect(appels).toHaveLength(2);
    await ecoleActive("http://api", "XYZ", 1000, t0);
    await ecoleActive("http://api", "XYZ", 1000, t0 + 61_000);
    expect(appels).toHaveLength(4);
  });
});

describe("console de la plateforme (décision 0054 de l'API)", () => {
  it("reconnaît admin.<domaine>, et lui seul", () => {
    expect(estAdresseConsole("admin.delibera.space", "delibera.space")).toBe(true);
    expect(estAdresseConsole("delibera.space", "delibera.space")).toBe(false);
    expect(estAdresseConsole("sji.delibera.space", "delibera.space")).toBe(false);
    expect(estAdresseConsole("admin.autre.space", "delibera.space")).toBe(false);
    expect(estAdresseConsole("admin.delibera.space", "")).toBe(false);
    expect(adresseConsole("https:", "delibera.space", "/app")).toBe(
      "https://admin.delibera.space/app/",
    );
  });

  it("isole la session : cookie de renouvellement à part, propre à la console", () => {
    expect(porteeCookies("admin.delibera.space", "delibera.space")).toEqual({
      domaine: undefined,
      renouvellement: "delibera_console_renouvellement",
    });
    expect(porteeCookies("sji.delibera.space", "delibera.space")).toEqual({
      domaine: "delibera.space",
      renouvellement: "delibera_renouvellement",
    });
    expect(porteeCookies("15.188.107.127", "delibera.space")).toEqual({
      domaine: undefined,
      renouvellement: "delibera_renouvellement",
    });
  });
});
