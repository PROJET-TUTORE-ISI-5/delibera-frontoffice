import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErreurApi } from "@/lib/api/probleme";
import { fabriquerDetail, fabriquerPage } from "@/test/fixtures/audit";

const { lireApi, config } = vi.hoisted(() => ({
  lireApi: vi.fn(),
  config: { sessionFictive: false },
}));
vi.mock("@/lib/api/serveur", () => ({ lireApi }));
vi.mock("@/lib/config", () => ({ config }));
vi.mock("next/server", () => ({ connection: vi.fn() }));

import { lireActions, lireEntree, lireJournal } from "./serveur";

beforeEach(() => {
  lireApi.mockReset();
  config.sessionFictive = false;
});

describe("lectures du journal", () => {
  it("demande la page à l'API, comptée à partir de zéro", async () => {
    // Étant donné une réponse de l'API
    const page = fabriquerPage([]);
    lireApi.mockResolvedValue(page);

    // Quand on lit la page 2 filtrée
    const resultat = await lireJournal({ action: "REFUS_ACCES" }, 2);

    // Alors l'API reçoit les filtres et la page 1
    expect(lireApi).toHaveBeenCalledWith("/journal-audit", {
      parametres: { action: "REFUS_ACCES", page: 1 },
    });
    expect(resultat).toEqual({ ok: true, page });
  });

  it("rend une période invalide comme un message", async () => {
    lireApi.mockRejectedValue(
      new ErreurApi({ status: 422, code: "PERIODE_INVALIDE", detail: "Période invalide." }),
    );
    await expect(lireJournal({ du: "2026-07-31", au: "2026-07-01" }, 1)).resolves.toEqual({
      ok: false,
      message: "Période invalide.",
    });
  });

  it("laisse remonter les autres erreurs", async () => {
    lireApi.mockRejectedValue(new ErreurApi({ status: 502 }));
    await expect(lireJournal({}, 1)).rejects.toBeInstanceOf(ErreurApi);
  });

  it("rend une entrée introuvable comme absente", async () => {
    lireApi.mockRejectedValueOnce(new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE" }));
    await expect(lireEntree(9)).resolves.toBeUndefined();

    lireApi.mockRejectedValueOnce(new ErreurApi({ status: 403 }));
    await expect(lireEntree(9)).rejects.toBeInstanceOf(ErreurApi);

    const detail = fabriquerDetail();
    lireApi.mockResolvedValueOnce(detail);
    await expect(lireEntree(88001)).resolves.toBe(detail);
    expect(lireApi).toHaveBeenLastCalledWith("/journal-audit/88001");
  });

  it("lit les actions de l'API", async () => {
    lireApi.mockResolvedValue([]);
    await lireActions();
    expect(lireApi).toHaveBeenCalledWith("/journal-audit/actions");
  });

  it("lit le journal fictif sans appeler l'API", async () => {
    // Étant donné la session fictive
    config.sessionFictive = true;

    // Alors les lectures viennent des données fictives
    const resultat = await lireJournal({}, 2);
    expect(resultat.ok && resultat.page.number).toBe(1);
    expect((await lireActions()).length).toBeGreaterThan(0);
    expect((await lireEntree(88000))?.entree.id).toBe(88000);
    expect(await lireJournal({ du: "2026-07-31", au: "2026-07-01" }, 1)).toMatchObject({
      ok: false,
    });
    expect(lireApi).not.toHaveBeenCalled();
  });
});
