import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/config", () => ({
  config: {
    sessionFictive: false,
    domaine: "delibera.space",
    apiUrl: "http://api",
    delaiApi: 1000,
    basePath: "/app",
    cookiesSecurises: true,
    dureeRenouvellement: 28_800,
  },
}));

import { oublierEcoles } from "@/lib/session/ecole-hote";

import { proxy } from "./proxy";

/** Page du client demandée sur une adresse de delibera.space, derrière Nginx en https. */
function requete(hote: string, chemin: string, cookie?: string) {
  return new NextRequest(new URL(`/app${chemin}`, `https://${hote}`), {
    headers: { host: hote, "x-forwarded-proto": "https", ...(cookie ? { cookie } : {}) },
    nextConfig: { basePath: "/app" },
  });
}

describe("proxy : adresse sans école active (décision 0053 de l'API)", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
    oublierEcoles();
  });

  it("renvoie toute page d'une école inconnue vers l'adresse générale", async () => {
    globalThis.fetch = vi.fn(
      async () => new Response(null, { status: 404 }),
    ) as unknown as typeof fetch;
    for (const chemin of ["/", "/bienvenue", "/connexion", "/etudiant/connexion"]) {
      const reponse = await proxy(requete("xyz.delibera.space", chemin));
      expect(reponse.status).toBe(307);
      expect(reponse.headers.get("location")).toBe("https://delibera.space/app/");
    }
  });

  it("renvoie un nom qui ne peut pas être un code, sans interroger l'API", async () => {
    const appel = vi.fn();
    globalThis.fetch = appel as unknown as typeof fetch;
    const reponse = await proxy(requete("n_importe_quoi.delibera.space", "/"));
    expect(reponse.headers.get("location")).toBe("https://delibera.space/app/");
    expect(appel).not.toHaveBeenCalled();
  });

  it("sert normalement l'adresse d'une école active et l'adresse générale", async () => {
    globalThis.fetch = vi.fn(async () => Response.json({ code: "SJI" })) as unknown as typeof fetch;
    const ecole = await proxy(requete("sji.delibera.space", "/connexion"));
    expect(ecole.headers.get("location")).toBeNull();
    const generale = await proxy(requete("delibera.space", "/connexion"));
    expect(generale.headers.get("location")).toBeNull();
  });

  it("sert la console : un visiteur va à la connexion, la session des écoles est ignorée", async () => {
    const appel = vi.fn();
    globalThis.fetch = appel as unknown as typeof fetch;
    const visiteur = await proxy(
      requete("admin.delibera.space", "/", "delibera_renouvellement=session-ecole"),
    );
    expect(visiteur.status).toBe(307);
    expect(visiteur.headers.get("location")).toMatch(
      /^https:\/\/admin\.delibera\.space\/app\/connexion\/?$/,
    );
    // Ni vitrine ni renouvellement : le cookie partagé des écoles n'est pas celui de la console
    expect(appel).not.toHaveBeenCalled();
    const connexion = await proxy(requete("admin.delibera.space", "/connexion"));
    expect(connexion.headers.get("location")).toBeNull();
  });

  it("renouvelle la session de la console avec son propre cookie, sans domaine", async () => {
    globalThis.fetch = vi.fn(async () =>
      Response.json(
        { jetonAcces: "acces-2", expireDans: 900 },
        {
          headers: {
            "set-cookie": "delibera_renouvellement=r-2; Path=/api/v1/auth; Max-Age=43200; HttpOnly",
          },
        },
      ),
    ) as unknown as typeof fetch;
    const reponse = await proxy(
      requete("admin.delibera.space", "/ecoles", "delibera_console_renouvellement=r-1"),
    );
    const poses = reponse.headers.getSetCookie().join("\n");
    expect(poses).toContain("delibera_console_renouvellement=r-2");
    expect(poses).not.toMatch(/Domain=/i);
    expect(poses).not.toMatch(/(^|\n)delibera_renouvellement=/);
  });
});
