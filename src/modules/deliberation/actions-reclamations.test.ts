import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const {
  autoriserReouverture,
  chargerEcsContestables,
  cloturerReclamation,
  demanderReouverture,
  enregistrerReclamation,
} = await import("./actions-reclamations");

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

describe("enregistrement", () => {
  it("envoie l'étudiant, l'EC facultatif, l'objet et le motif", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9, statut: "RECUE" }, { status: 201 }));
    const r = await enregistrerReclamation(3, {
      inscriptionAnnuelleId: 12,
      resultatEcId: 1201,
      objet: " Note ",
      motif: " Erreur ",
    });
    expect(r.ok).toBe(true);
    expect(appel()).toEqual({
      url: "/deliberations/3/reclamations",
      methode: "POST",
      corps: { inscriptionAnnuelleId: 12, resultatEcId: 1201, objet: "Note", motif: "Erreur" },
    });
  });

  it("omet l'EC pour une contestation de décision", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9 }, { status: 201 }));
    await enregistrerReclamation(3, { inscriptionAnnuelleId: 12, objet: "D", motif: "M" });
    expect(appel().corps).toEqual({ inscriptionAnnuelleId: 12, objet: "D", motif: "M" });
  });

  it("exige l'étudiant, l'objet et le motif avant d'appeler l'API", async () => {
    expect(
      await enregistrerReclamation(3, { inscriptionAnnuelleId: 0, objet: "D", motif: "M" }),
    ).toMatchObject({ ok: false });
    expect(
      await enregistrerReclamation(3, { inscriptionAnnuelleId: 12, objet: " ", motif: "M" }),
    ).toMatchObject({ ok: false });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("reprend le détail de l'API pour une réclamation invalide", async () => {
    fetchApi.mockResolvedValue(probleme(422, "RECLAMATION_INVALIDE", "Non publiée."));
    expect(
      await enregistrerReclamation(3, { inscriptionAnnuelleId: 12, objet: "D", motif: "M" }),
    ).toMatchObject({ ok: false, code: "RECLAMATION_INVALIDE", message: "Non publiée." });
  });
});

describe("réouverture et clôture", () => {
  it("demande la réouverture avec un motif", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9, statut: "EN_INSTRUCTION" }));
    expect((await demanderReouverture(9, " Erreur ")).ok).toBe(true);
    expect(appel()).toEqual({
      url: "/reclamations/9/demande-reouverture",
      methode: "POST",
      corps: { motif: "Erreur" },
    });
  });

  it("autorise la réouverture au nom de la délibération", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9 }));
    expect((await autoriserReouverture(3, 9, "Confirmée")).ok).toBe(true);
    expect(appel()).toEqual({
      url: "/deliberations/3/reouverture",
      methode: "POST",
      corps: { reclamationId: 9, motif: "Confirmée" },
    });
  });

  it("clôt avec un statut et une issue", async () => {
    fetchApi.mockResolvedValue(Response.json({ id: 9, statut: "REJETEE" }));
    expect((await cloturerReclamation(9, "REJETEE", "Non fondée")).ok).toBe(true);
    expect(appel()).toEqual({
      url: "/reclamations/9/cloture",
      methode: "POST",
      corps: { statut: "REJETEE", issue: "Non fondée" },
    });
  });

  it("refuse un motif vide sans appeler l'API et rattache MOTIF_OBLIGATOIRE au champ", async () => {
    expect(await demanderReouverture(9, " ")).toMatchObject({ ok: false, champ: "motif" });
    expect(await cloturerReclamation(9, "REJETEE", "")).toMatchObject({ champ: "motif" });
    expect(fetchApi).not.toHaveBeenCalled();
    fetchApi.mockResolvedValue(probleme(422, "MOTIF_OBLIGATOIRE"));
    expect(await autoriserReouverture(3, 9, "x")).toMatchObject({ champ: "motif" });
  });

  it("reprend le détail d'une transition interdite", async () => {
    fetchApi.mockResolvedValue(probleme(422, "TRANSITION_INTERDITE", "Non clôturée."));
    expect(await demanderReouverture(9, "x")).toMatchObject({ message: "Non clôturée." });
  });
});

describe("EC contestables", () => {
  it("liste les EC du dossier", async () => {
    fetchApi.mockResolvedValue(
      Response.json({
        ues: [{ ecs: [{ resultatEcId: 5, code: "EC1", libelle: "Analyse" }] }],
      }),
    );
    expect(await chargerEcsContestables(4)).toEqual({
      ok: true,
      valeur: [{ resultatEcId: 5, code: "EC1", libelle: "Analyse" }],
    });
    expect(appel().url).toBe("/situations/4");
  });
});
