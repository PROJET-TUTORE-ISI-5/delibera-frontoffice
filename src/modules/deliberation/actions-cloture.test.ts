import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { chargerSynthese, constituerJury, publierResultats, validerDeliberation } =
  await import("./actions-cloture");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string, detail = "Détail de l'API.") {
  return Response.json(
    { status, code, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

function appel(i = 0) {
  const [url, init] = fetchApi.mock.calls[i]!;
  return {
    url: String(url).replace(/^.*\/api\/v1/, ""),
    methode: init?.method,
    corps: init?.body === undefined ? undefined : (JSON.parse(String(init.body)) as unknown),
  };
}

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("jury", () => {
  it("remplace la composition : président et membres", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 4 }));
    expect((await constituerJury(4, 2, [5, 6])).ok).toBe(true);
    expect(appel()).toEqual({
      url: "/deliberations/4/jury",
      methode: "PUT",
      corps: { presidentId: 2, membreIds: [5, 6] },
    });
  });

  it("exige un président et un membre avant d'appeler l'API", async () => {
    expect(await constituerJury(4, undefined, [5])).toMatchObject({ ok: false });
    expect(await constituerJury(4, 2, [])).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("rend le détail d'un jury invalide", async () => {
    fetchApi.mockResolvedValue(
      probleme(422, "JURY_INVALIDE", "Seuls les comptes actifs de l'école peuvent siéger."),
    );
    expect(await constituerJury(4, 2, [9])).toEqual({
      ok: false,
      code: "JURY_INVALIDE",
      message: "Seuls les comptes actifs de l'école peuvent siéger.",
    });
  });
});

describe("clôture", () => {
  it("lit la synthèse, valide puis publie", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json({ validable: true }))
      .mockResolvedValueOnce(Response.json({ acquisEnregistres: 3 }))
      .mockResolvedValueOnce(Response.json({ datePublication: "2026-12-22" }));
    await chargerSynthese(4);
    await validerDeliberation(4);
    expect(await publierResultats(4)).toEqual({
      ok: true,
      valeur: { datePublication: "2026-12-22" },
    });
    expect([appel(0), appel(1), appel(2)].map((a) => `${a.methode} ${a.url}`)).toEqual([
      "GET /deliberations/4/synthese",
      "POST /deliberations/4/validation",
      "POST /deliberations/4/publication",
    ]);
  });

  it("signale les dossiers en attente", async () => {
    fetchApi.mockResolvedValue(probleme(422, "DOSSIERS_EN_ATTENTE"));
    expect(await validerDeliberation(4)).toMatchObject({
      ok: false,
      code: "DOSSIERS_EN_ATTENTE",
      message: "Des dossiers attendent encore une décision du jury.",
    });
  });
});
