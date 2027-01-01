import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { config } = vi.hoisted(() => ({
  config: { sessionFictive: false, apiUrl: "http://api", delaiApi: 1000, basePath: "/app" },
}));
vi.mock("@/lib/config", () => ({ config }));

import { lireVitrine, urlLogoVitrine } from "./vitrine";

describe("vitrine d'une école (décision 0053 de l'API)", () => {
  const original = globalThis.fetch;
  beforeEach(() => {
    config.sessionFictive = false;
  });
  afterEach(() => {
    globalThis.fetch = original;
  });

  function repondre(reponse: Response | Error) {
    const appels: string[] = [];
    globalThis.fetch = vi.fn(async (url: string) => {
      appels.push(url);
      if (reponse instanceof Error) throw reponse;
      return reponse;
    }) as unknown as typeof fetch;
    return appels;
  }

  it("lit le nom, le sigle et la présence du logo, sans jeton", async () => {
    const appels = repondre(
      Response.json({ code: "EFI", nom: "École fictive I", sigle: "EFI", logo: true }),
    );
    expect(await lireVitrine("EFI")).toEqual({
      code: "EFI",
      nom: "École fictive I",
      sigle: "EFI",
      logo: true,
    });
    expect(appels).toEqual(["http://api/api/v1/vitrine/ecoles/EFI"]);
  });

  it("distingue une école inconnue (null) d'une API muette (undefined)", async () => {
    repondre(new Response(null, { status: 404 }));
    expect(await lireVitrine("XYZ")).toBeNull();
    repondre(new Response(null, { status: 503 }));
    expect(await lireVitrine("EFI")).toBeUndefined();
    repondre(new Error("injoignable"));
    expect(await lireVitrine("EFI")).toBeUndefined();
  });

  it("sert le logo par le relais du client", () => {
    expect(urlLogoVitrine("EFI")).toBe("/app/api/v1/vitrine/ecoles/EFI/logo");
  });
});
