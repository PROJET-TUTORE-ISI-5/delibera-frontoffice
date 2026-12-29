import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));

const {
  creerEcole,
  inviterAdministrateur,
  modifierEcole,
  parametrerEcole,
  reactiverEcole,
  remplacerAdministrateur,
  renvoyerLienAdministrateur,
  suspendreEcole,
} = await import("./actions");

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

describe("modifierEcole (PATCH /ecoles/{id})", () => {
  it("n'envoie que les champs transmis, puis revalide le tableau de bord, la liste et la fiche", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 3 }));
    expect(
      await modifierEcole(3, { nom: " École renommée ", doubleAuthentification: false }),
    ).toEqual({ ok: true });
    expect(appel().url).toMatch(/\/api\/v1\/ecoles\/3$/);
    expect(appel()).toMatchObject({
      methode: "PATCH",
      corps: { nom: "École renommée", doubleAuthentification: false },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/plateforme");
    expect(revalidatePath).toHaveBeenCalledWith("/plateforme/ecoles");
    expect(revalidatePath).toHaveBeenCalledWith("/plateforme/ecoles/3");
  });

  it("n'appelle pas l'API quand rien ne change, ni pour un nom vide", async () => {
    expect(await modifierEcole(3, {})).toEqual({ ok: true });
    expect(await modifierEcole(3, { nom: "  " })).toMatchObject({
      ok: false,
      erreurs: { nom: expect.any(String) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("place NOM_OBLIGATOIRE sous le nom et signale une école inconnue", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "NOM_OBLIGATOIRE"));
    expect(await modifierEcole(3, { nom: "x" })).toMatchObject({
      erreurs: { nom: "Détail de l'API." },
    });
    fetchApi.mockResolvedValueOnce(probleme(404, "RESSOURCE_INTROUVABLE"));
    expect(await modifierEcole(99, { nom: "x" })).toEqual({
      ok: false,
      message: "Cette école est introuvable.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("parametrerEcole (PATCH /ecoles/courante)", () => {
  it("règle l'école du jeton sans en donner l'identifiant (BNF12), puis revalide toute l'application", async () => {
    fetchApi.mockResolvedValue(Response.json({ code: "ECO", sigle: "EDX" }));
    expect(await parametrerEcole({ sigle: " EDX ", doubleAuthentification: true })).toEqual({
      ok: true,
    });
    expect(appel().url).toMatch(/\/api\/v1\/ecoles\/courante$/);
    expect(appel()).toMatchObject({
      methode: "PATCH",
      corps: { sigle: "EDX", doubleAuthentification: true },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("place SIGLE_INVALIDE et FUSEAU_HORAIRE_INVALIDE sous leur champ, avec le détail de l'API", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "SIGLE_INVALIDE"));
    expect(await parametrerEcole({ sigle: "EDX" })).toMatchObject({
      erreurs: { sigle: "Détail de l'API." },
    });
    fetchApi.mockResolvedValueOnce(probleme(422, "FUSEAU_HORAIRE_INVALIDE"));
    expect(await parametrerEcole({ fuseauHoraire: "Europe/Nulle-Part" })).toMatchObject({
      erreurs: { fuseauHoraire: "Détail de l'API." },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("n'appelle pas l'API quand rien ne change, ni pour un sigle trop court", async () => {
    expect(await parametrerEcole({})).toEqual({ ok: true });
    expect(await parametrerEcole({ sigle: "E" })).toMatchObject({
      ok: false,
      erreurs: { sigle: expect.any(String) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("rend le refus d'un compte sans école lisible, sans le placer sous un champ", async () => {
    fetchApi.mockResolvedValue(probleme(403, "ACCES_REFUSE"));
    const resultat = await parametrerEcole({ nom: "École d’exemple" });
    expect(resultat).toMatchObject({ ok: false, message: expect.any(String) });
    expect(resultat.ok ? {} : (resultat.erreurs ?? {})).toEqual({});
  });
});

describe("administrateurs de l'école (décision 0045)", () => {
  const ADMIN = { prenom: "Paul", nom: "Mbarga", email: " Paul@SJI.test " };

  it("invite un administrateur (POST), adresse normalisée, puis revalide la fiche", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 31 }, { status: 201 }));
    expect(await inviterAdministrateur(3, ADMIN)).toEqual({ ok: true });
    expect(appel().url).toMatch(/\/api\/v1\/ecoles\/3\/administrateurs$/);
    expect(appel()).toMatchObject({
      methode: "POST",
      corps: { prenom: "Paul", nom: "Mbarga", email: "paul@sji.test" },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/plateforme/ecoles/3");
  });

  it("remplace un administrateur en attente (PUT) et renvoie son lien (POST …/lien)", async () => {
    fetchApi.mockImplementation(async () => Response.json({ id: 31 }));
    expect(await remplacerAdministrateur(3, 31, ADMIN)).toEqual({ ok: true });
    expect(appel()).toMatchObject({ methode: "PUT" });
    expect(appel().url).toMatch(/\/ecoles\/3\/administrateurs\/31$/);
    expect(await renvoyerLienAdministrateur(3, 31)).toEqual({ ok: true });
    expect(appel(1)).toMatchObject({ methode: "POST", corps: undefined });
    expect(appel(1).url).toMatch(/\/ecoles\/3\/administrateurs\/31\/lien$/);
  });

  it("place les refus de l'API sous l'adresse, ou en message pour un administrateur actif", async () => {
    fetchApi.mockResolvedValueOnce(probleme(409, "COMPTE_DEJA_DANS_L_ECOLE"));
    expect(await inviterAdministrateur(3, ADMIN)).toMatchObject({
      erreurs: { email: expect.any(String) },
    });
    fetchApi.mockResolvedValueOnce(probleme(409, "EMAIL_DEJA_UTILISE"));
    expect(await inviterAdministrateur(3, ADMIN)).toMatchObject({
      erreurs: { email: expect.any(String) },
    });
    fetchApi.mockResolvedValueOnce(probleme(409, "ADMINISTRATEUR_DEJA_ACTIF"));
    const refus = await renvoyerLienAdministrateur(3, 30);
    expect(refus).toMatchObject({ ok: false, message: expect.any(String) });
    expect(refus).not.toHaveProperty("erreurs");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("n'appelle pas l'API pour une adresse invalide", async () => {
    expect(await inviterAdministrateur(3, { ...ADMIN, email: "pas-une-adresse" })).toMatchObject({
      ok: false,
      erreurs: { email: expect.any(String) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
