import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { cheminSansLangue, proxy } from "./proxy";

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
