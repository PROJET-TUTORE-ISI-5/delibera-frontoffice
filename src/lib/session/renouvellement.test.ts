import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renouvelerJetons } from "./renouvellement";

const COOKIE_API =
  "delibera_renouvellement=r-2; Path=/api/v1/auth; Max-Age=43000; HttpOnly; Secure; SameSite=Strict";

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("renouvelerJetons", () => {
  it("envoie le cookie et l'origine, puis lit le jeton d'accès et le nouveau cookie", async () => {
    // Étant donné une API qui accepte le renouvellement
    fetchApi.mockResolvedValueOnce(
      Response.json(
        { jetonAcces: "a-2", expireDans: 900 },
        { headers: { "set-cookie": COOKIE_API } },
      ),
    );
    // Quand le serveur renouvelle
    const issue = await renouvelerJetons("http://api", "r-1", 1000, "http://15.188.107.127");
    // Alors la requête suit le contrat et les jetons sont complets
    const [url, options] = fetchApi.mock.calls[0]!;
    expect(String(url)).toBe("http://api/api/v1/auth/renouvellement");
    expect(options?.method).toBe("POST");
    const enTetes = new Headers(options?.headers);
    expect(enTetes.get("cookie")).toBe("delibera_renouvellement=r-1");
    expect(enTetes.get("origin")).toBe("http://15.188.107.127");
    expect(issue).toEqual({
      statut: "renouvele",
      jetons: {
        jetonAcces: "a-2",
        expireDans: 900,
        jetonRenouvellement: "r-2",
        dureeRenouvellement: 43000,
      },
    });
  });

  it("signale un renouvellement concurrent sans fermer la session", async () => {
    fetchApi.mockResolvedValueOnce(
      Response.json({ status: 401, code: "RENOUVELLEMENT_CONCURRENT" }, { status: 401 }),
    );
    expect(await renouvelerJetons("http://api", "r-1", 1000, undefined)).toEqual({
      statut: "concurrent",
    });
  });

  it.each([
    [
      "une session révoquée",
      Response.json({ status: 401, code: "SESSION_REVOQUEE" }, { status: 401 }),
    ],
    [
      "une origine refusée",
      Response.json({ status: 403, code: "ORIGINE_NON_AUTORISEE" }, { status: 403 }),
    ],
    ["une réponse sans cookie", Response.json({ jetonAcces: "a-2", expireDans: 900 })],
  ])("refuse %s", async (_cas, reponse) => {
    fetchApi.mockResolvedValueOnce(reponse);
    expect(await renouvelerJetons("http://api", "r-1", 1000, undefined)).toEqual({
      statut: "refuse",
    });
  });

  it("refuse quand l'API est injoignable", async () => {
    fetchApi.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await renouvelerJetons("http://api", "r-1", 1000, undefined)).toEqual({
      statut: "refuse",
    });
  });
});
