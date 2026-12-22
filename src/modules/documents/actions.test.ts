import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { genererPV, signerPV } = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string, detail = "Détail de l'API.") {
  return Response.json(
    { status, code, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

function appel(i = 0) {
  const [url, init] = fetchApi.mock.calls[i]!;
  return { url: String(url).replace(/^.*\/api\/v1/, ""), methode: init?.method };
}

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("procès-verbaux", () => {
  it("génère une version du PV", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 4, version: 2 }, { status: 201 }));
    expect(await genererPV(3)).toMatchObject({ ok: true, valeur: { version: 2 } });
    expect(appel()).toEqual({ url: "/deliberations/3/proces-verbaux", methode: "POST" });
  });

  it("enregistre la signature", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 4, signePar: "M. Exemple" }));
    expect((await signerPV(4)).ok).toBe(true);
    expect(appel()).toEqual({ url: "/proces-verbaux/4/signature", methode: "POST" });
  });

  it("reprend le détail de l'API pour PV_DEJA_SIGNE et PV_NON_SIGNABLE", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "PV_DEJA_SIGNE", "Version 1 signée."));
    expect(await genererPV(3)).toMatchObject({ ok: false, message: "Version 1 signée." });
    fetchApi.mockResolvedValueOnce(probleme(422, "PV_NON_SIGNABLE", "Résultats changés."));
    expect(await signerPV(4)).toMatchObject({
      code: "PV_NON_SIGNABLE",
      message: "Résultats changés.",
    });
  });

  it("traduit une génération simultanée et refuse un identifiant invalide", async () => {
    fetchApi.mockResolvedValue(probleme(409, "PV_EN_COURS"));
    expect(await genererPV(3)).toMatchObject({ message: expect.stringMatching(/déjà en cours/) });
    expect(await signerPV(0)).toMatchObject({ ok: false });
    expect(fetchApi).toHaveBeenCalledTimes(1);
  });
});
