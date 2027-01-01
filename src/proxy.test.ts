import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { cheminSansLangue, cibleInterne, proxy } from "./proxy";

/** Requête vers une page du client web (basePath /app), avec ses cookies et en-têtes. */
function requete(chemin: string, enTetes: Record<string, string> = {}) {
  return new NextRequest(new URL(`/app${chemin}`, "http://localhost"), {
    headers: enTetes,
    nextConfig: { basePath: "/app" },
  });
}

/** Adresse interne vers laquelle la page est réécrite (en-tête posé par Next.js). */
function reecriture(reponse: Response) {
  const cible = reponse.headers.get("x-middleware-rewrite");
  return cible ? new URL(cible).pathname : undefined;
}

describe("proxy : langue de la page (décision 0019)", () => {
  it("réécrit une page connectée vers la langue choisie, sans changer l'URL visible", async () => {
    const reponse = await proxy(
      requete("/deliberations", { cookie: "delibera_acces=jeton; DELIBERA_LANGUE=en" }),
    );
    expect(reponse.status).toBe(200);
    expect(reecriture(reponse)).toBe("/app/en/deliberations");
  });

  it("suit la langue du navigateur sans choix enregistré", async () => {
    const reponse = await proxy(requete("/connexion", { "accept-language": "en-GB,en;q=0.9" }));
    expect(reecriture(reponse)).toBe("/app/en/connexion");
  });

  it("prend le français par défaut, accueil compris", async () => {
    const reponse = await proxy(requete("/", { cookie: "delibera_acces=jeton" }));
    // NextURL garde la barre finale de l'accueil (/app/) ; le routage l'ignore.
    expect(reecriture(reponse)).toMatch(/^\/app\/fr\/?$/);
  });
});

describe("proxy : derrière Nginx en https (décision 0053 de l'API)", () => {
  it("réécrit vers le serveur Next en http, même si la requête arrive en https", async () => {
    const reponse = await proxy(
      new NextRequest(new URL("/app/connexion", "https://efi.delibera.space"), {
        headers: { "x-forwarded-proto": "https" },
        nextConfig: { basePath: "/app" },
      }),
    );
    const cible = new URL(reponse.headers.get("x-middleware-rewrite") ?? "");
    expect(cible.protocol).toBe("http:");
    expect(cible.pathname).toBe("/app/fr/connexion");
  });
});

describe("cibleInterne : réécriture interne, même origine que le serveur Next", () => {
  const derriereNginx = new NextRequest(new URL("/app/audit", "https://sji.delibera.space"), {
    headers: { "x-forwarded-proto": "https", "x-forwarded-host": "sji.delibera.space" },
    nextConfig: { basePath: "/app" },
  });
  const href = "https://sji.delibera.space/app/fr/audit?onglet=2";

  it("reprend le protocole de Nginx, HOSTNAME et PORT en production", () => {
    const cible = cibleInterne(derriereNginx, href, {
      NODE_ENV: "production",
      HOSTNAME: "localhost",
      PORT: "3002",
    });
    expect(cible.href).toBe("https://localhost:3002/app/fr/audit?onglet=2");
  });

  it("reste en http sur une adresse de boucle locale, que Next normalise (sinon EPROTO)", () => {
    for (const HOSTNAME of ["127.0.0.1", "::1"]) {
      const cible = cibleInterne(derriereNginx, href, {
        NODE_ENV: "production",
        HOSTNAME,
        PORT: "3002",
      });
      expect(cible.protocol).toBe("http:");
      expect(cible.host).toBe("sji.delibera.space");
    }
  });

  it("reste en http hors production ou sans HOSTNAME/PORT", () => {
    expect(
      cibleInterne(derriereNginx, href, { NODE_ENV: "development", HOSTNAME: "h", PORT: "1" })
        .protocol,
    ).toBe("http:");
    expect(cibleInterne(derriereNginx, href, { NODE_ENV: "production" }).href).toBe(
      "http://sji.delibera.space/app/fr/audit?onglet=2",
    );
  });

  it("suit un accès en http direct (adresse IP)", () => {
    const direct = new NextRequest(new URL("/app/audit", "http://15.188.107.127"), {
      nextConfig: { basePath: "/app" },
    });
    expect(
      cibleInterne(direct, "http://15.188.107.127/app/fr/audit", {
        NODE_ENV: "production",
        HOSTNAME: "localhost",
        PORT: "3002",
      }).href,
    ).toBe("http://localhost:3002/app/fr/audit");
  });
});

describe("proxy : seconde passe sur la requête réécrite", () => {
  it("laisse passer /fr/connexion sans session, sans renvoyer vers la connexion", async () => {
    // En production, le proxy revoit la requête réécrite vers /{langue}/… (test de fumée de la CI)
    const reponse = await proxy(requete("/fr/connexion"));
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get("location")).toBeNull();
    expect(reecriture(reponse)).toBeUndefined();
  });

  it("garde la protection d'une page réécrite sans session", async () => {
    const reponse = await proxy(requete("/en/deliberations"));
    expect(reponse.status).toBe(307);
    const vers = new URL(reponse.headers.get("location") ?? "");
    expect(vers.pathname).toBe("/app/connexion");
    expect(vers.searchParams.get("suite")).toBe("/deliberations");
  });

  it("retire seulement un premier segment de langue", () => {
    expect(cheminSansLangue("/fr/connexion")).toBe("/connexion");
    expect(cheminSansLangue("/en")).toBe("/");
    expect(cheminSansLangue("/fr")).toBe("/");
    expect(cheminSansLangue("/francais/x")).toBe("/francais/x");
    expect(cheminSansLangue("/deliberations")).toBe("/deliberations");
  });
});

describe("proxy : espace étudiant (décision 0048)", () => {
  it("renvoie vers la connexion étudiant sans session étudiant, même avec celle du personnel", async () => {
    const reponse = await proxy(requete("/etudiant/dettes", { cookie: "delibera_acces=jeton" }));
    expect(reponse.status).toBe(307);
    const vers = new URL(reponse.headers.get("location") ?? "");
    expect(vers.pathname).toBe("/app/etudiant/connexion");
    expect(vers.searchParams.get("suite")).toBe("/etudiant/dettes");
  });

  it("ouvre l'espace étudiant avec sa session, et pas l'espace du personnel", async () => {
    const etudiant = await proxy(requete("/etudiant", { cookie: "delibera_etudiant_acces=jeton" }));
    expect(reecriture(etudiant)).toBe("/app/fr/etudiant");
    const personnel = await proxy(
      requete("/deliberations", { cookie: "delibera_etudiant_acces=jeton" }),
    );
    expect(new URL(personnel.headers.get("location") ?? "").pathname).toBe("/app/connexion");
  });

  it("laisse la connexion et l'activation étudiant sans session", async () => {
    for (const page of ["/etudiant/connexion", "/etudiant/activation"]) {
      const reponse = await proxy(requete(page));
      expect(reponse.headers.get("location")).toBeNull();
      expect(reecriture(reponse)).toBe(`/app/fr${page}`);
    }
  });

  it("renouvelle la session étudiant avec le jeton du corps", async () => {
    const appels: Array<{ url: string; corps: unknown }> = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      appels.push({ url, corps: JSON.parse(String(init.body)) });
      return new Response(
        JSON.stringify({ jetonAcces: "neuf", jetonRenouvellement: "suivant", expireDans: 900 }),
        { headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;
    try {
      const reponse = await proxy(
        requete("/etudiant", { cookie: "delibera_etudiant_renouvellement=ancien" }),
      );
      expect(appels[0]?.url).toMatch(/\/api\/v1\/auth\/etudiant\/renouvellement$/);
      expect(appels[0]?.corps).toEqual({ jetonRenouvellement: "ancien" });
      expect(reecriture(reponse)).toBe("/app/fr/etudiant");
      expect(reponse.cookies.get("delibera_etudiant_acces")?.value).toBe("neuf");
      expect(reponse.cookies.get("delibera_etudiant_renouvellement")?.value).toBe("suivant");
    } finally {
      globalThis.fetch = original;
    }
  });
});
