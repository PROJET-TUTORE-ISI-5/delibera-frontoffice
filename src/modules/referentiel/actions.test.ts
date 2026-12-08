import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const {
  ajouterSemestre,
  changerStatutAnnee,
  creerAnnee,
  enregistrerClasse,
  enregistrerCycle,
  enregistrerElementCatalogue,
  enregistrerFiliere,
  enregistrerMaquette,
  enregistrerNiveau,
  supprimerMaquette,
} = await import("./actions");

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

// Lot B : routes réelles de l'API (README du module referentiel de delibera-core-api).
function requete(i = 0) {
  const [url, init] = fetchApi.mock.calls[i]!;
  return { url: String(url), methode: init?.method };
}

describe("années académiques", () => {
  it("crée l'année (POST /annees-academiques) avec ses dates ISO", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 3 }, { status: 201 }));
    const valeurs = { code: "2027-2028", dateDebut: "2027-09-01", dateFin: "2028-07-31" };
    expect(await creerAnnee(valeurs)).toEqual({ ok: true, id: 3 });
    expect(appel()).toMatchObject({ methode: "POST", corps: valeurs });
    expect(appel().url).toMatch(/\/api\/v1\/annees-academiques$/);
  });

  it("place DATES_INVALIDES sous la date de fin", async () => {
    fetchApi.mockResolvedValue(probleme(422, "DATES_INVALIDES"));
    const valeurs = { code: "2027-2028", dateDebut: "2027-09-01", dateFin: "2028-07-31" };
    expect(await creerAnnee(valeurs)).toMatchObject({ erreurs: { dateFin: expect.any(String) } });
  });

  it("change le statut par la route de la transition (POST …/{id}/cloture)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 2, statut: "CLOTUREE" }));
    expect(await changerStatutAnnee(2, "cloture")).toMatchObject({ ok: true });
    expect(requete()).toMatchObject({ methode: "POST" });
    expect(requete().url).toMatch(/\/api\/v1\/annees-academiques\/2\/cloture$/);
  });

  it("affiche le détail de l'API pour une transition refusée", async () => {
    fetchApi.mockResolvedValue(probleme(409, "TRANSITION_ANNEE_INVALIDE"));
    expect(await changerStatutAnnee(2, "archivage")).toEqual({
      ok: false,
      message: "Détail de l'API.",
    });
  });

  it("n'appelle pas l'API pour une transition inconnue", async () => {
    // Une Server Function reçoit n'importe quelle valeur du navigateur.
    const resultat = await changerStatutAnnee(2, "suppression" as "cloture");
    expect(resultat).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("ajoute un semestre (POST …/{id}/semestres) et place le rang pris sous le rang", async () => {
    fetchApi.mockResolvedValueOnce(Response.json({ id: 203 }, { status: 201 }));
    expect(await ajouterSemestre(2, { libelle: "Semestre 3", rang: "3" })).toEqual({
      ok: true,
      id: 203,
    });
    expect(appel()).toMatchObject({ methode: "POST", corps: { libelle: "Semestre 3", rang: 3 } });
    expect(appel().url).toMatch(/\/api\/v1\/annees-academiques\/2\/semestres$/);

    fetchApi.mockResolvedValueOnce(probleme(409, "RANG_SEMESTRE_DEJA_UTILISE"));
    expect(await ajouterSemestre(2, { libelle: "Semestre 3", rang: "3" })).toMatchObject({
      erreurs: { rang: expect.any(String) },
    });
  });

  it("affiche le détail de l'API quand l'année ne change plus", async () => {
    fetchApi.mockResolvedValue(probleme(409, "ANNEE_NON_MODIFIABLE"));
    expect(await ajouterSemestre(1, { libelle: "Semestre 3", rang: "3" })).toEqual({
      ok: false,
      message: "Détail de l'API.",
    });
  });
});

describe("enregistrerFiliere", () => {
  const filiere = { code: "ISI", libelle: "Informatique", cycleId: "7", niveauIds: ["13", "14"] };

  it("crée la filière avec ses niveaux couverts (POST /filieres)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 42 }, { status: 201 }));
    expect(await enregistrerFiliere(null, filiere)).toEqual({ ok: true, id: 42 });
    expect(appel().corps).toEqual({
      code: "ISI",
      libelle: "Informatique",
      cycleId: 7,
      niveauIds: [13, 14],
    });
  });

  it("modifie le code et le libellé, puis les niveaux couverts (deux PUT)", async () => {
    fetchApi.mockImplementation(async () => Response.json({ id: 42 }));
    expect(await enregistrerFiliere(42, filiere)).toMatchObject({ ok: true });
    expect(appel(0)).toMatchObject({
      methode: "PUT",
      corps: { code: "ISI", libelle: "Informatique" },
    });
    expect(appel(0).url).toMatch(/\/api\/v1\/filieres\/42$/);
    expect(appel(1)).toMatchObject({ methode: "PUT", corps: { niveauIds: [13, 14] } });
    expect(appel(1).url).toMatch(/\/api\/v1\/filieres\/42\/niveaux$/);
  });

  it("place NIVEAU_UTILISE sous les niveaux couverts, avec le détail de l'API", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json({ id: 42 }))
      .mockResolvedValueOnce(probleme(409, "NIVEAU_UTILISE"));
    expect(await enregistrerFiliere(42, filiere)).toMatchObject({
      ok: false,
      erreurs: { niveauIds: "Détail de l'API." },
    });
  });
});

describe("enregistrerClasse", () => {
  const classe = {
    anneeId: "2",
    libelle: "Ing 1 A",
    niveauId: "11",
    filiereId: "42",
    specialiteId: "",
  };

  it("envoie la classe sans spécialité (null)", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 61 }, { status: 201 }));
    expect(await enregistrerClasse(null, classe)).toEqual({ ok: true, id: 61 });
    expect(appel()).toMatchObject({
      methode: "POST",
      corps: { specialiteId: null, filiereId: 42 },
    });
  });

  it("place FILIERE_NE_COUVRE_PAS_NIVEAU sous la filière", async () => {
    fetchApi.mockResolvedValue(probleme(422, "FILIERE_NE_COUVRE_PAS_NIVEAU"));
    expect(await enregistrerClasse(61, classe)).toMatchObject({
      erreurs: { filiereId: expect.any(String) },
    });
  });
});

describe("enregistrerElementCatalogue", () => {
  it("modifie un EC (PUT /ecs/{id})", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 85, code: "UML", libelle: "UML" }));
    expect(await enregistrerElementCatalogue("ecs", 85, { code: "UML", libelle: "UML" })).toEqual({
      ok: true,
      id: 85,
    });
    expect(requete()).toMatchObject({ methode: "PUT" });
    expect(requete().url).toMatch(/\/api\/v1\/ecs\/85$/);
  });

  it("n'appelle pas l'API pour un catalogue inconnu", async () => {
    const resultat = await enregistrerElementCatalogue("autres" as "ues", null, {
      code: "X",
      libelle: "X",
    });
    expect(resultat).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("maquettes", () => {
  const maquette = {
    ueId: "71",
    niveauId: "11",
    semestreId: "201",
    obligatoire: true,
    filiereIds: ["42"],
    specialiteIds: [],
    enseignements: [
      {
        ecId: "81",
        credits: "3",
        typesEvaluation: [{ nature: "SN" as const, libelle: "Examen", pourcentage: "100" }],
      },
    ],
  };

  it("place FILIERE_NE_COUVRE_PAS_NIVEAU sous les filières de la maquette", async () => {
    fetchApi.mockResolvedValue(probleme(422, "FILIERE_NE_COUVRE_PAS_NIVEAU"));
    expect(await enregistrerMaquette(null, maquette)).toMatchObject({
      erreurs: { filiereIds: expect.any(String) },
    });
    expect(appel()).toMatchObject({ methode: "POST" });
  });

  it("affiche en message général le détail de POURCENTAGES_INVALIDES, qui nomme l'EC", async () => {
    fetchApi.mockResolvedValue(probleme(422, "POURCENTAGES_INVALIDES"));
    expect(await enregistrerMaquette(91, maquette)).toEqual({
      ok: false,
      message: "Détail de l'API.",
    });
    expect(appel().url).toMatch(/\/api\/v1\/maquettes\/91$/);
  });

  it("supprime une UE programmée (DELETE /maquettes/{id}, 204)", async () => {
    fetchApi.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await supprimerMaquette(91)).toEqual({ ok: true });
    expect(requete()).toMatchObject({ methode: "DELETE" });
    expect(requete().url).toMatch(/\/api\/v1\/maquettes\/91$/);
    expect(revalidatePath).toHaveBeenCalledWith("/referentiel");
  });

  it("affiche un message général pour un 400 de Spring sans code", async () => {
    fetchApi.mockResolvedValue(probleme(400, undefined));
    expect(await enregistrerMaquette(null, maquette)).toMatchObject({
      ok: false,
      message: "Certaines informations sont invalides.",
    });
  });
});
