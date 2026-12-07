import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const { enregistrerCycle, enregistrerNiveau } = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string | undefined, extensions = {}) {
  return Response.json(
    { status, code, detail: "Détail de l'API.", ...extensions },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

function appel(i = 0) {
  const [url, init] = fetchApi.mock.calls[i]!;
  return {
    url: String(url),
    methode: init?.method,
    corps: JSON.parse(String(init?.body)) as unknown,
    autorisation: (init?.headers as Record<string, string>).authorization,
  };
}

const NIVEAU = {
  code: "ING3",
  numero: "3",
  libelle: "Ing 3",
  diplomant: false,
  cycleId: "1",
  niveauSuivantId: "14",
};

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("enregistrerCycle", () => {
  it("crée le cycle (POST /cycles) avec le jeton de la session et revalide l'écran", async () => {
    fetchApi.mockResolvedValue(
      Response.json({ id: 51, code: "ING", libelle: "Cycle Ingénieur" }, { status: 201 }),
    );
    const resultat = await enregistrerCycle(null, { code: " ING ", libelle: "Cycle Ingénieur" });
    expect(resultat).toEqual({ ok: true, id: 51 });
    expect(appel()).toMatchObject({
      methode: "POST",
      corps: { code: "ING", libelle: "Cycle Ingénieur" },
      autorisation: "Bearer jeton-1",
    });
    expect(appel().url).toMatch(/\/api\/v1\/cycles$/);
    expect(revalidatePath).toHaveBeenCalledWith("/referentiel");
  });

  it("modifie le cycle (PUT /cycles/{id})", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 51, code: "ING", libelle: "Ingénieur" }));
    expect(await enregistrerCycle(51, { code: "ING", libelle: "Ingénieur" })).toEqual({
      ok: true,
      id: 51,
    });
    expect(appel()).toMatchObject({ methode: "PUT" });
    expect(appel().url).toMatch(/\/api\/v1\/cycles\/51$/);
  });

  it("place CODE_CYCLE_DEJA_UTILISE sous le champ code", async () => {
    fetchApi.mockResolvedValue(probleme(409, "CODE_CYCLE_DEJA_UTILISE"));
    const resultat = await enregistrerCycle(null, { code: "ING", libelle: "Cycle Ingénieur" });
    expect(resultat).toMatchObject({ ok: false, erreurs: { code: expect.any(String) } });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("n'appelle pas l'API pour un formulaire invalide", async () => {
    const resultat = await enregistrerCycle(null, { code: "", libelle: "Cycle" });
    expect(resultat).toMatchObject({ ok: false, erreurs: { code: "Saisissez le code." } });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("enregistrerNiveau", () => {
  it("envoie le corps attendu par l'API (nombres, niveau suivant)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 13 }, { status: 201 }));
    expect(await enregistrerNiveau(null, NIVEAU)).toEqual({ ok: true, id: 13 });
    expect(appel().corps).toEqual({
      code: "ING3",
      numero: 3,
      libelle: "Ing 3",
      diplomant: false,
      cycleId: 1,
      niveauSuivantId: 14,
    });
  });

  it("place la boucle et le niveau déjà précédé sous le niveau suivant, avec le détail de l'API", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "CHAINE_NIVEAUX_EN_BOUCLE"));
    expect(await enregistrerNiveau(13, NIVEAU)).toMatchObject({
      ok: false,
      erreurs: { niveauSuivantId: "Détail de l'API." },
    });
    fetchApi.mockResolvedValueOnce(probleme(409, "NIVEAU_DEJA_PRECEDE"));
    expect(await enregistrerNiveau(13, NIVEAU)).toMatchObject({
      ok: false,
      erreurs: { niveauSuivantId: "Détail de l'API." },
    });
  });

  it("place CODE_NIVEAU_DEJA_UTILISE sous le code et les violations (400) sous leurs champs", async () => {
    fetchApi.mockResolvedValueOnce(probleme(409, "CODE_NIVEAU_DEJA_UTILISE"));
    expect(await enregistrerNiveau(null, NIVEAU)).toMatchObject({
      erreurs: { code: expect.any(String) },
    });
    fetchApi.mockResolvedValueOnce(
      probleme(400, undefined, { violations: [{ champ: "libelle", message: "Trop long." }] }),
    );
    expect(await enregistrerNiveau(null, NIVEAU)).toMatchObject({
      erreurs: { libelle: "Trop long." },
    });
  });

  it("signale un niveau disparu (404) sans erreur de champ", async () => {
    fetchApi.mockResolvedValue(probleme(404, "RESSOURCE_INTROUVABLE"));
    const resultat = await enregistrerNiveau(99, NIVEAU);
    expect(resultat).toMatchObject({ ok: false });
    expect(resultat.ok === false && resultat.erreurs).toBeFalsy();
  });
});
