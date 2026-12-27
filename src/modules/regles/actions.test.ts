import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ValeursParametres, ValeursRegle } from "./schemas";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));

const { enregistrerJeuParametres, enregistrerRegle } = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string | undefined, extra: object = {}) {
  return Response.json(
    { status, code, detail: "Détail de l'API.", ...extra },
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

const REGLE: ValeursRegle = {
  code: "ing-n1-n2",
  libelle: "Passage d’Ing 1 en Ing 2",
  niveauId: "11",
  filiereId: "",
  specialiteId: "",
  dateEffet: "2026-09-01",
  combinaison: "ET",
  conditions: [
    {
      variable: "CREDITS_ANNUELS",
      operateur: "SUP_EGAL",
      valeur: "45",
      derogeable: true,
      seuilLimite: "42",
      niveauId: "",
      ueId: "",
    },
  ],
};

const JEU: ValeursParametres = {
  anneeId: "2",
  portee: "ECOLE",
  cycleId: "",
  niveauId: "",
  creditsAnnee: "60",
  noteValidation: "10",
  noteEliminatoire: "7",
  capitalisationEC: true,
  modeRattrapage: "REMPLACE_SN",
  modeMoyenne: "PONDEREE_PAR_CREDITS",
  combinaisonCC: "MOYENNE",
  traitementAbsence: "ZERO",
  delaiReclamationJours: "7",
  historiqueAnnees: "3",
  presumerCreditsAnterieurs: false,
  presumerTroncCommun: false,
};

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("enregistrerRegle", () => {
  it("crée le brouillon (POST /regles-passage), sans activer", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 8 }, { status: 201 }));
    expect(await enregistrerRegle({ type: "creation" }, REGLE, false)).toEqual({ ok: true, id: 8 });
    expect(fetchApi).toHaveBeenCalledTimes(1);
    expect(appel()).toMatchObject({
      url: "/regles-passage",
      methode: "POST",
      corps: {
        code: "ING-N1-N2",
        niveauId: 11,
        conditions: [{ ordre: 1, valeur: 45, seuilLimite: 42 }],
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/regles", "layout");
  });

  it("enregistre puis active (POST /regles-passage/{id}/activation)", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json({ id: 8 }))
      .mockResolvedValueOnce(Response.json({ id: 8 }));
    expect(await enregistrerRegle({ type: "modification", id: 8 }, REGLE, true)).toEqual({
      ok: true,
      id: 8,
    });
    expect(appel(0)).toMatchObject({ url: "/regles-passage/8", methode: "PUT" });
    expect(appel(1)).toMatchObject({ url: "/regles-passage/8/activation", methode: "POST" });
  });

  it("crée une nouvelle version sans renvoyer le code ni la portée", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9 }, { status: 201 }));
    await enregistrerRegle({ type: "nouvelle-version", id: 1 }, REGLE, false);
    const { url, corps } = appel();
    expect(url).toBe("/regles-passage/1/nouvelle-version");
    expect(corps).not.toHaveProperty("code");
    expect(corps).not.toHaveProperty("niveauId");
    expect(corps).toMatchObject({ libelle: REGLE.libelle, combinaison: "ET" });
  });

  it("garde l'identifiant du brouillon quand l'activation est refusée", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json({ id: 9 }, { status: 201 }))
      .mockResolvedValueOnce(probleme(422, "SEUIL_LIMITE_INVALIDE"));
    const resultat = await enregistrerRegle({ type: "nouvelle-version", id: 1 }, REGLE, true);
    expect(resultat).toMatchObject({ ok: false, id: 9 });
    expect(resultat.ok || resultat.message).toBe(
      "Le brouillon est enregistré, mais la règle ne peut pas être activée : Détail de l'API.",
    );
  });

  it("place un code déjà pris sous le code et les violations sous la bonne condition", async () => {
    fetchApi.mockResolvedValueOnce(probleme(409, "CODE_REGLE_DEJA_UTILISE"));
    expect(await enregistrerRegle({ type: "creation" }, REGLE, false)).toMatchObject({
      erreurs: { code: expect.any(String) },
    });
    fetchApi.mockResolvedValueOnce(
      probleme(400, undefined, {
        violations: [{ champ: "conditions[0].seuilLimite", message: "trop haut" }],
      }),
    );
    expect(await enregistrerRegle({ type: "creation" }, REGLE, false)).toMatchObject({
      erreurs: { "conditions.0.seuilLimite": "trop haut" },
    });
  });

  it("n'appelle pas l'API pour une règle invalide", async () => {
    const invalide = { ...REGLE, conditions: [{ ...REGLE.conditions[0]!, seuilLimite: "46" }] };
    expect(await enregistrerRegle({ type: "creation" }, invalide, true)).toMatchObject({
      ok: false,
      erreurs: { "conditions.0.seuilLimite": expect.stringMatching(/inférieur/) },
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("enregistrerJeuParametres", () => {
  it("modifie sur place un jeu modifiable (PUT /parametres-deliberation/{id})", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 1 }));
    expect(await enregistrerJeuParametres({ type: "modification", id: 1 }, JEU, false)).toEqual({
      ok: true,
      id: 1,
    });
    expect(appel()).toMatchObject({
      url: "/parametres-deliberation/1",
      methode: "PUT",
      corps: { anneeId: 2, portee: "ECOLE", cycleId: null, noteEliminatoire: 7 },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/parametres", "layout");
  });

  it("crée une nouvelle version d'un jeu figé, sans sa portée, puis l'active", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json({ id: 7 }, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ id: 7 }));
    await enregistrerJeuParametres({ type: "nouvelle-version", id: 3 }, JEU, true);
    expect(appel(0).url).toBe("/parametres-deliberation/3/nouvelle-version");
    expect(appel(0).corps).not.toHaveProperty("anneeId");
    expect(appel(0).corps).not.toHaveProperty("portee");
    expect(appel(1).url).toBe("/parametres-deliberation/7/activation");
  });

  it("place le refus NOTE_ELIMINATOIRE_INVALIDE sous la note éliminatoire", async () => {
    fetchApi.mockResolvedValueOnce(probleme(422, "NOTE_ELIMINATOIRE_INVALIDE"));
    expect(await enregistrerJeuParametres({ type: "creation" }, JEU, false)).toMatchObject({
      erreurs: { noteEliminatoire: expect.any(String) },
    });
  });

  it("refuse une cible illisible sans appeler l'API", async () => {
    const cible = { type: "modification", id: -1 } as const;
    expect(await enregistrerJeuParametres(cible, JEU, false)).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
