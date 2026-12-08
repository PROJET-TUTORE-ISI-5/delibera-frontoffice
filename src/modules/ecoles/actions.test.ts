import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const { creerEcole, reactiverEcole, suspendreEcole } = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string) {
  return Response.json(
    { status, code, detail: "Détail de l'API." },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

function appel(i = 0) {
  const [url, init] = fetchApi.mock.calls[i]!;
  return {
    url: String(url),
    methode: init?.method,
    corps: init?.body === undefined ? undefined : (JSON.parse(String(init.body)) as unknown),
  };
}

const ECOLE = {
  code: "eco",
  nom: "École d’exemple",
  sigle: "ECO",
  fuseauHoraire: "Africa/Douala",
  doubleAuthentification: true,
  administrateur: { prenom: "Awa", nom: "Fictive", email: "admin@eco.exemple.test" },
};

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("creerEcole (POST /ecoles)", () => {
  it("envoie l'école et son administrateur, code en majuscules, puis revalide la liste", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 7 }, { status: 201 }));
    expect(await creerEcole(ECOLE)).toEqual({ ok: true, id: 7 });
    expect(appel().url).toMatch(/\/api\/v1\/ecoles$/);
    expect(appel()).toMatchObject({ methode: "POST", corps: { ...ECOLE, code: "ECO" } });
    expect(revalidatePath).toHaveBeenCalledWith("/plateforme/ecoles");
  });

  it("place le code déjà pris sous le code et l'adresse déjà prise sous l'e-mail", async () => {
    fetchApi.mockResolvedValueOnce(probleme(409, "CODE_ECOLE_DEJA_UTILISE"));
    expect(await creerEcole(ECOLE)).toMatchObject({ erreurs: { code: expect.any(String) } });
    fetchApi.mockResolvedValueOnce(probleme(409, "EMAIL_DEJA_UTILISE"));
    expect(await creerEcole(ECOLE)).toMatchObject({
      erreurs: { "administrateur.email": expect.any(String) },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("place les refus 422 de l'API sous le sigle et le fuseau, avec son détail", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "SIGLE_INVALIDE"));
    expect(await creerEcole(ECOLE)).toMatchObject({ erreurs: { sigle: "Détail de l'API." } });
    fetchApi.mockResolvedValueOnce(probleme(422, "FUSEAU_HORAIRE_INVALIDE"));
    expect(await creerEcole(ECOLE)).toMatchObject({
      erreurs: { fuseauHoraire: "Détail de l'API." },
    });
  });

  it("n'appelle pas l'API pour un formulaire invalide", async () => {
    expect(await creerEcole({ ...ECOLE, sigle: "E" })).toMatchObject({
      ok: false,
      erreurs: { sigle: expect.any(String) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("suspendreEcole et reactiverEcole", () => {
  it("suspend avec le motif (POST /ecoles/{id}/suspension)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 3, statut: "SUSPENDUE" }));
    expect(await suspendreEcole(3, { motif: " Contrat échu " })).toEqual({ ok: true });
    expect(appel().url).toMatch(/\/api\/v1\/ecoles\/3\/suspension$/);
    expect(appel().corps).toEqual({ motif: "Contrat échu" });
  });

  it("refuse une suspension sans motif sans appeler l'API, et place MOTIF_OBLIGATOIRE sous le motif", async () => {
    expect(await suspendreEcole(3, { motif: "" })).toMatchObject({
      erreurs: { motif: expect.any(String) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
    fetchApi.mockResolvedValue(probleme(422, "MOTIF_OBLIGATOIRE"));
    expect(await suspendreEcole(3, { motif: "x" })).toMatchObject({
      erreurs: { motif: "Détail de l'API." },
    });
  });

  it("réactive (POST /ecoles/{id}/reactivation) et signale une école inconnue", async () => {
    fetchApi.mockResolvedValueOnce(Response.json({ id: 3, statut: "ACTIVE" }));
    expect(await reactiverEcole(3)).toEqual({ ok: true });
    expect(appel()).toMatchObject({ methode: "POST", corps: undefined });
    fetchApi.mockResolvedValueOnce(probleme(404, "RESSOURCE_INTROUVABLE"));
    expect(await reactiverEcole(99)).toEqual({
      ok: false,
      message: "Cette école est introuvable.",
    });
  });
});
