import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));

const { creerDeliberation, lancerPreDeliberation, ouvrirSeance } = await import("./actions");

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
  revalidatePath.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("creerDeliberation", () => {
  it("crée la délibération de l'année et du niveau (POST /deliberations)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9, statut: "EN_PREPARATION" }, { status: 201 }));

    const resultat = await creerDeliberation(2, 11);

    expect(appel()).toEqual({
      url: "/deliberations",
      methode: "POST",
      corps: { anneeId: 2, niveauId: 11 },
    });
    expect(resultat).toMatchObject({ ok: true, valeur: { id: 9 } });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("traduit une délibération déjà existante (409)", async () => {
    fetchApi.mockResolvedValue(probleme(409, "DELIBERATION_EXISTANTE"));
    expect(await creerDeliberation(2, 11)).toEqual({
      ok: false,
      code: "DELIBERATION_EXISTANTE",
      message: "Une délibération existe déjà pour cette année et ce niveau.",
    });
  });

  it("refuse sans appeler l'API si l'année ou le niveau manque", async () => {
    expect(await creerDeliberation(0, 11)).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("lancerPreDeliberation", () => {
  it("lance le calcul et rend le rapport", async () => {
    fetchApi.mockResolvedValue(Response.json({ situations: 48, parEtat: { ADMIS: 30 } }));
    const resultat = await lancerPreDeliberation(7);
    expect(appel()).toMatchObject({ url: "/deliberations/7/pre-deliberation", methode: "POST" });
    expect(resultat).toMatchObject({ ok: true, valeur: { situations: 48 } });
  });

  it("renvoie vers les paramètres si aucun jeu n'est actif", async () => {
    fetchApi.mockResolvedValue(probleme(422, "AUCUN_PARAMETRE_ACTIF"));
    const resultat = await lancerPreDeliberation(7);
    expect(resultat).toMatchObject({ ok: false, code: "AUCUN_PARAMETRE_ACTIF" });
    expect(!resultat.ok && resultat.message).toMatch(/Paramètres de délibération/);
  });

  it("reprend le détail de l'API quand la séance est déjà ouverte", async () => {
    fetchApi.mockResolvedValue(probleme(422, "TRANSITION_INTERDITE", "La séance est ouverte."));
    expect(await lancerPreDeliberation(7)).toMatchObject({
      ok: false,
      message: "La séance est ouverte.",
    });
  });
});

describe("ouvrirSeance", () => {
  it("ouvre la séance (POST /deliberations/{id}/seance)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 7, statut: "EN_SEANCE" }));
    expect(await ouvrirSeance(7)).toMatchObject({ ok: true, valeur: { statut: "EN_SEANCE" } });
    expect(appel()).toMatchObject({ url: "/deliberations/7/seance", methode: "POST" });
  });

  it("explique un jury non constitué", async () => {
    fetchApi.mockResolvedValue(probleme(422, "JURY_INVALIDE"));
    expect(await ouvrirSeance(7)).toMatchObject({
      ok: false,
      message: "Le jury n’est pas constitué : un président et au moins un membre.",
    });
  });
});
