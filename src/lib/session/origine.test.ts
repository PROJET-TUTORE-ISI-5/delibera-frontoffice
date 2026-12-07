import { describe, expect, it } from "vitest";

import { origineClient } from "./origine";

describe("origineClient", () => {
  it("reprend le protocole et l'hôte transmis par Nginx", () => {
    // Étant donné une requête relayée par Nginx en HTTPS
    const enTetes = new Headers({ host: "15.188.107.127", "x-forwarded-proto": "https" });
    // Quand on reconstitue l'origine / Alors c'est celle que voit le navigateur
    expect(origineClient(enTetes)).toBe("https://15.188.107.127");
  });

  it("préfère X-Forwarded-Host et ne garde que la première valeur", () => {
    const enTetes = new Headers({
      host: "127.0.0.1:3002",
      "x-forwarded-host": "delibera.exemple.cm, proxy.interne",
      "x-forwarded-proto": "https, http",
    });
    expect(origineClient(enTetes)).toBe("https://delibera.exemple.cm");
  });

  it("se rabat sur l'adresse demandée sans en-tête Host", () => {
    expect(origineClient(new Headers(), { protocol: "http:", host: "localhost:3000" })).toBe(
      "http://localhost:3000",
    );
  });

  it("ne devine rien sans hôte", () => {
    expect(origineClient(new Headers())).toBeUndefined();
  });
});
