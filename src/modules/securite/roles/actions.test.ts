import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const { creerRole, dupliquerRole, modifierRole, supprimerRole } = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string, detail: string) {
  return Response.json(
    { status, code, detail },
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

const ROLE = {
  id: 120,
  code: "RESP_SCOL",
  libelle: "Responsable de la scolarité",
  predefini: false,
  permissions: ["STATS_CONSULTER"],
};

beforeEach(() => {
  revalidatePath.mockReset();
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("creerRole", () => {
  it("envoie code (en majuscules), libellé et permissions sans doublon : POST /roles", async () => {
    fetchApi.mockResolvedValue(Response.json(ROLE, { status: 201 }));
    const resultat = await creerRole({
      code: " resp_scol ",
      libelle: "Responsable de la scolarité",
      permissions: ["STATS_CONSULTER", "STATS_CONSULTER"],
    });
    expect(resultat).toEqual({ ok: true, id: 120 });
    expect(appels()).toEqual([
      {
        requete: "POST /roles",
        corps: {
          code: "RESP_SCOL",
          libelle: "Responsable de la scolarité",
          permissions: ["STATS_CONSULTER"],
        },
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/roles");
  });

  it("place CODE_ROLE_DEJA_UTILISE sous le code, avec le message de l'API", async () => {
    const detail = "Le code AUDITEUR est déjà utilisé par un autre rôle.";
    fetchApi.mockResolvedValue(probleme(409, "CODE_ROLE_DEJA_UTILISE", detail));
    expect(await creerRole({ code: "AUDITEUR", libelle: "Auditeur bis", permissions: [] })).toEqual(
      { ok: false, message: detail, erreurs: { code: detail } },
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("n'appelle pas l'API sans code", async () => {
    const resultat = await creerRole({ code: "  ", libelle: "Sans code", permissions: [] });
    expect(resultat).toMatchObject({ ok: false, erreurs: { code: "Saisissez le code du rôle." } });
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("modifierRole", () => {
  it("remplace libellé et permissions, sans code : PUT /roles/{id}", async () => {
    fetchApi.mockResolvedValue(Response.json(ROLE));
    expect(
      await modifierRole(120, { libelle: "Scolarité", permissions: ["STATS_CONSULTER"] }),
    ).toEqual({ ok: true, id: 120 });
    expect(appels()).toEqual([
      {
        requete: "PUT /roles/120",
        corps: { libelle: "Scolarité", permissions: ["STATS_CONSULTER"] },
      },
    ]);
  });

  it("rend le message de l'API pour un rôle prédéfini", async () => {
    const detail = "Un rôle prédéfini est en lecture seule : dupliquez-le pour créer une variante.";
    fetchApi.mockResolvedValue(probleme(422, "ROLE_PREDEFINI_NON_MODIFIABLE", detail));
    expect(await modifierRole(4, { libelle: "Auditeur", permissions: [] })).toMatchObject({
      ok: false,
      message: detail,
    });
  });
});

describe("dupliquerRole", () => {
  it("envoie le code et le libellé de la copie : POST /roles/{id}/duplication", async () => {
    fetchApi.mockResolvedValue(Response.json({ ...ROLE, id: 121 }, { status: 201 }));
    expect(
      await dupliquerRole(4, { code: "auditeur_externe", libelle: "Auditeur externe" }),
    ).toEqual({ ok: true, id: 121 });
    expect(appels()).toEqual([
      {
        requete: "POST /roles/4/duplication",
        corps: { code: "AUDITEUR_EXTERNE", libelle: "Auditeur externe" },
      },
    ]);
  });
});

describe("supprimerRole", () => {
  it("supprime un rôle libre : DELETE /roles/{id}", async () => {
    fetchApi.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await supprimerRole(120)).toEqual({ ok: true });
    expect(appels()).toEqual([{ requete: "DELETE /roles/120", corps: undefined }]);
    expect(revalidatePath).toHaveBeenCalledWith("/roles");
  });

  it("rend ROLE_ATTRIBUE comme un message, sans erreur de champ", async () => {
    const detail = "Ce rôle est encore attribué : retirez-le des comptes avant de le supprimer.";
    fetchApi.mockResolvedValue(probleme(409, "ROLE_ATTRIBUE", detail));
    const resultat = await supprimerRole(52);
    expect(resultat).toMatchObject({ ok: false, message: detail });
    expect(resultat.ok ? undefined : resultat.erreurs?.code).toBeUndefined();
  });
});
