import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErreurApi } from "@/lib/api/probleme";

const appelerApi = vi.fn();
vi.mock("@/lib/api/serveur", () => ({ appelerApi: (...a: unknown[]) => appelerApi(...a) }));
vi.mock("@/lib/config", () => ({
  config: {
    sessionFictive: false,
    basePath: "/app",
    cookiesSecurises: false,
    dureeRenouvellement: 1800,
  },
}));
const magasin = { set: vi.fn(), get: vi.fn(), delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => magasin }));
const redirect = vi.fn((vers: string) => {
  throw new Error(`REDIRECT:${vers}`);
});
vi.mock("next/navigation", () => ({ redirect: (v: string) => redirect(v) }));

const { connecterEtudiant, deposerReclamation } = await import("./actions");

const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("actions de l'espace étudiant (décision 0048)", () => {
  it("ouvre la session dans les cookies étudiant puis va à la page demandée", async () => {
    appelerApi.mockResolvedValue({ jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 });
    await expect(
      connecterEtudiant(
        {},
        formulaire({
          ecole: "ECO",
          matricule: "FX25-0101",
          motDePasse: "secret",
          suite: "/etudiant/dettes",
        }),
      ),
    ).rejects.toThrow("REDIRECT:/etudiant/dettes");
    expect(appelerApi).toHaveBeenCalledWith("/auth/etudiant/connexion", {
      methode: "POST",
      corps: { ecole: "ECO", matricule: "FX25-0101", motDePasse: "secret" },
      jeton: null,
    });
    expect(magasin.set.mock.calls.map((c) => c[0])).toEqual([
      "delibera_etudiant_acces",
      "delibera_etudiant_renouvellement",
    ]);
  });

  it("refuse un retour hors de l'espace étudiant", async () => {
    appelerApi.mockResolvedValue({ jetonAcces: "a", jetonRenouvellement: "r", expireDans: 900 });
    await expect(
      connecterEtudiant(
        {},
        formulaire({ ecole: "E", matricule: "M", motDePasse: "p", suite: "/utilisateurs" }),
      ),
    ).rejects.toThrow("REDIRECT:/etudiant");
  });

  it("donne un message neutre si les identifiants sont faux", async () => {
    appelerApi.mockRejectedValue(new ErreurApi({ status: 401, code: "IDENTIFIANTS_INVALIDES" }));
    const etat = await connecterEtudiant(
      {},
      formulaire({ ecole: "ECO", matricule: "FX25-0101", motDePasse: "faux" }),
    );
    expect(etat.message).toBe("Code de l’école, matricule ou mot de passe incorrect.");
    expect(etat.valeurs).toEqual({ ecole: "ECO", matricule: "FX25-0101" });
  });

  it("signale une réclamation hors délai", async () => {
    magasin.get.mockReturnValue({ value: "jeton" });
    appelerApi.mockRejectedValue(new ErreurApi({ status: 422, code: "RECLAMATION_HORS_DELAI" }));
    const r = await deposerReclamation({ situationId: 101, objet: "Note", motif: "Erreur" });
    expect(r).toEqual({ ok: false, message: "Le délai de réclamation est passé." });
    expect(appelerApi).toHaveBeenCalledWith("/etudiant/reclamations", {
      methode: "POST",
      corps: { situationId: 101, objet: "Note", motif: "Erreur" },
      jeton: "jeton",
    });
  });
});
