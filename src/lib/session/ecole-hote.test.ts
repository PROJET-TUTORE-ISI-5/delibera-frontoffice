import { afterEach, describe, expect, it, vi } from "vitest";

import {
  adresseGenerale,
  alignerSurEcole,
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
