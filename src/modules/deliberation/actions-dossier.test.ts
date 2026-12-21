import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { confirmerEnLot, recalculer, relever, statuer } = await import("./actions-dossier");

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

describe("statuer", () => {
  it("envoie la décision, le motif, les UE exigées et le verrou", async () => {
    fetchApi.mockResolvedValue(Response.json({ deliberationId: 1, situation: { id: 5 } }));
    const resultat = await statuer(301, {
      etat: "SOUS_CONDITION",
      motif: "  Progression au second semestre ",
      maquetteUeIds: [41],
      verrou: 3,
    });
    expect(appel()).toEqual({
      url: "/propositions/301/decision",
      methode: "POST",
      corps: {
        etat: "SOUS_CONDITION",
        motif: "Progression au second semestre",
        maquetteUeIds: [41],
        verrou: 3,
      },
    });
    expect(resultat.ok).toBe(true);
  });

  it("refuse sans motif, ou sous condition sans UE, sans appeler l'API", async () => {
    expect(
      await statuer(301, { etat: "ADMIS", motif: " ", maquetteUeIds: [], verrou: 0 }),
    ).toMatchObject({ ok: false, champ: "motif" });
    expect(
      await statuer(301, { etat: "SOUS_CONDITION", motif: "M", maquetteUeIds: [], verrou: 0 }),
    ).toMatchObject({ ok: false, champ: "ues" });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("signale un conflit de verrou (409)", async () => {
    fetchApi.mockResolvedValue(probleme(409, "MODIFICATION_CONCURRENTE"));
    const resultat = await statuer(301, {
      etat: "ADMIS",
      motif: "M",
      maquetteUeIds: [],
      verrou: 0,
    });
    expect(resultat).toMatchObject({ ok: false, code: "MODIFICATION_CONCURRENTE" });
    expect(!resultat.ok && resultat.message).toMatch(/modifié par quelqu’un d’autre/);
  });
});

describe("autres actions du jury", () => {
  it("confirme en lot et rend le nombre de décisions", async () => {
    fetchApi.mockResolvedValue(Response.json({ decisions: 2 }));
    expect(await confirmerEnLot(7, [301, 302], "Conformes")).toEqual({ ok: true, valeur: 2 });
    expect(appel()).toEqual({
      url: "/deliberations/7/decisions",
      methode: "POST",
      corps: { propositionIds: [301, 302], motif: "Conformes" },
    });
  });

  it("relève une note et traduit un relèvement invalide", async () => {
    fetchApi.mockResolvedValue(probleme(422, "RELEVEMENT_INVALIDE"));
    const resultat = await relever(905, { nouvelleNote: 10, motif: "Report", verrou: 1 });
    expect(appel()).toEqual({
      url: "/resultats-ec/905/relevement",
      methode: "POST",
      corps: { nouvelleNote: 10, motif: "Report", verrou: 1 },
    });
    expect(resultat).toMatchObject({ ok: false, champ: "note" });
  });

  it("refuse une note au-delà de 20 sans appeler l'API", async () => {
    expect(await relever(905, { nouvelleNote: 21, motif: "M", verrou: 0 })).toMatchObject({
      ok: false,
      champ: "note",
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("recalcule un dossier pendant une réouverture", async () => {
    fetchApi.mockResolvedValue(Response.json({ situation: { id: 9 } }));
    await recalculer(8, { motif: "Note corrigée", verrou: 2 });
    expect(appel()).toMatchObject({ url: "/situations/8/recalcul", methode: "POST" });
  });
});
