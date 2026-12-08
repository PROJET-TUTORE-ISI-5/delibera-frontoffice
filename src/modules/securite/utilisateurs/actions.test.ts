import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const { enregistrerCompte, reinitialiserDoubleAuthentification } = await import("./actions");
const { affectationVide } = await import("./schemas");
type Valeurs = import("./schemas").ValeursCompte;
type Fiche = import("./types").CompteDetail;

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string) {
  return Response.json(
    { status, code, detail: "Détail de l'API." },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

/** Appels faits à l'API, dans l'ordre : « VERBE /chemin » et corps JSON. */
function appels() {
  return fetchApi.mock.calls.map(([url, init]) => ({
    requete: `${init?.method ?? "GET"} ${new URL(String(url)).pathname.replace("/api/v1", "")}`,
    corps: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
  }));
}

const NOUVEAU: Valeurs = {
  prenom: "Awa",
  nom: "Fictive",
  email: "A.Fictive@exemple.test",
  affectations: [
    { ...affectationVide("2026-09-01"), roleId: "2", typePerimetre: "CYCLE", perimetreId: "20" },
  ],
};

const FICHE: Fiche = {
  id: 4,
  prenom: "Aline",
  nom: "Ewane",
  email: "a.ewane@exemple.test",
  statut: "ACTIF",
  creeLe: "2025-09-02T09:00:00Z",
  derniereConnexion: null,
  nbEchecs: 0,
  verrouilleJusqua: null,
  sessionsOuvertes: 0,
  doubleAuthentificationExigee: true,
  totpEnregistreLe: null,
  affectations: [301, 302].map((id) => ({
    id,
    roleId: id === 301 ? 2 : 3,
    roleCode: id === 301 ? "GESTIONNAIRE" : "AUDITEUR",
    roleLibelle: id === 301 ? "Gestionnaire académique" : "Auditeur",
    typePerimetre: "ECOLE" as const,
    perimetreId: null,
    perimetreLibelle: "École d'exemple",
    dateDebut: "2025-09-01",
    dateFin: null,
    valide: true,
  })),
  jurys: [],
};

/** Formulaire de modification : garde 301, retire 302, ajoute un rôle sur le niveau 13. */
const MODIFIE: Valeurs = {
  prenom: "Aline",
  nom: "Ewane-Mbida",
  email: FICHE.email,
  affectations: [
    {
      affectationId: "301",
      roleId: "2",
      typePerimetre: "ECOLE",
      perimetreId: "",
      debut: "2025-09-01",
      fin: "",
    },
    { ...affectationVide("2026-09-01"), roleId: "3", typePerimetre: "NIVEAU", perimetreId: "13" },
  ],
};

beforeEach(() => {
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("enregistrerCompte : création", () => {
  it("crée le compte et ses rôles en un appel (POST /utilisateurs), au format de l'API", async () => {
    fetchApi.mockResolvedValue(Response.json({ ...FICHE, id: 9 }, { status: 201 }));
    expect(await enregistrerCompte(null, NOUVEAU)).toEqual({ ok: true });
    expect(appels()).toEqual([
      {
        requete: "POST /utilisateurs",
        corps: {
          email: "a.fictive@exemple.test",
          prenom: "Awa",
          nom: "Fictive",
          affectations: [
            {
              roleId: 2,
              typePerimetre: "CYCLE",
              perimetreId: 20,
              dateDebut: "2026-09-01",
              dateFin: null,
            },
          ],
        },
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/utilisateurs");
  });

  it("place EMAIL_DEJA_UTILISE sous l'adresse", async () => {
    fetchApi.mockResolvedValue(probleme(409, "EMAIL_DEJA_UTILISE"));
    expect(await enregistrerCompte(null, NOUVEAU)).toMatchObject({
      ok: false,
      erreurs: { email: "Cette adresse est déjà utilisée par un compte." },
    });
  });
});

describe("enregistrerCompte : modification", () => {
  it("relit la fiche, corrige le nom (PATCH), ajoute puis retire les rôles", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json(FICHE))
      .mockResolvedValueOnce(Response.json(FICHE))
      .mockResolvedValueOnce(Response.json({ id: 303 }, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    expect(await enregistrerCompte(4, MODIFIE)).toEqual({ ok: true });
    expect(appels()).toEqual([
      { requete: "GET /utilisateurs/4", corps: undefined },
      { requete: "PATCH /utilisateurs/4", corps: { prenom: "Aline", nom: "Ewane-Mbida" } },
      {
        requete: "POST /utilisateurs/4/affectations",
        corps: {
          roleId: 3,
          typePerimetre: "NIVEAU",
          perimetreId: 13,
          dateDebut: "2026-09-01",
          dateFin: null,
        },
      },
      { requete: "DELETE /utilisateurs/4/affectations/302", corps: undefined },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/utilisateurs");
  });

  it("place un rôle refusé sous le champ de sa ligne, sans retirer les anciens rôles", async () => {
    fetchApi
      .mockResolvedValueOnce(Response.json(FICHE))
      .mockResolvedValueOnce(Response.json(FICHE))
      .mockResolvedValueOnce(probleme(422, "PERIMETRE_INTROUVABLE"));

    expect(await enregistrerCompte(4, MODIFIE)).toEqual({
      ok: false,
      message: "Détail de l'API.",
      erreurs: { "affectations.1.perimetreId": "Détail de l'API." },
    });
    expect(appels().map((a) => a.requete)).not.toContain("DELETE /utilisateurs/4/affectations/302");
    // Le nom, lui, est enregistré : l'écran est rechargé.
    expect(revalidatePath).toHaveBeenCalledWith("/utilisateurs");
  });

  it("n'appelle pas l'API pour un formulaire invalide", async () => {
    const resultat = await enregistrerCompte(4, { ...MODIFIE, prenom: " " });
    expect(resultat).toMatchObject({ ok: false, erreurs: { prenom: "Saisissez le prénom." } });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("opérations sur un compte", () => {
  it("réinitialise la double authentification par la route de l'API", async () => {
    fetchApi.mockResolvedValue(Response.json(FICHE));
    expect(await reinitialiserDoubleAuthentification(4)).toEqual({ ok: true });
    expect(appels()).toEqual([
      {
        requete: "POST /utilisateurs/4/reinitialisation-double-authentification",
        corps: undefined,
      },
    ]);
  });
});
