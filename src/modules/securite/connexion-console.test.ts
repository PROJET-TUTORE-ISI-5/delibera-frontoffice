import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/config", () => ({
  config: { domaine: "delibera.space", cookiesSecurises: true, basePath: "/app" },
}));
vi.mock("@/lib/session/serveur", () => ({ memoriserEtape: vi.fn(), ouvrirSession: vi.fn() }));

import type { ErreurApi } from "@/lib/api/probleme";

import { ecranDeRefus, enTetesNavigateur } from "./connexion";

const erreur = (code: string) => ({ code, status: 403, probleme: {} }) as unknown as ErreurApi;

describe("console de la plateforme (décision 0054 de l'API), avec un domaine", () => {
  it("envoie l'origine du navigateur à l'API", () => {
    const enTetes = enTetesNavigateur(
      new Headers({ host: "admin.delibera.space", "x-forwarded-proto": "https" }),
    );
    expect(enTetes.origin).toBe("https://admin.delibera.space");
  });

  it("conduit un compte de la plateforme vers la console, un autre vers l'adresse générale", () => {
    expect(ecranDeRefus(erreur("CONSOLE_REQUISE"))).toEqual({
      type: "console-requise",
      titulaire: undefined,
      adresse: "https://admin.delibera.space/app/",
    });
    expect(ecranDeRefus(erreur("CONSOLE_RESERVEE"))).toMatchObject({
      type: "console-reservee",
      adresse: "https://delibera.space/app/",
    });
  });
});
