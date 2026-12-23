import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { delaiReprise, estCoupure, useEnvoiRepris } from "./use-envoi-repris";

type R = { ok: boolean; code?: string };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function vider() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

/** Le compte à rebours avance d'une seconde par rendu : une seconde par `act`. */
async function attendre(secondes: number) {
  for (let i = 0; i < secondes; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
}

describe("envoi repris après une coupure", () => {
  it("allonge le délai à chaque échec, jusqu'à 30 s", () => {
    expect([1, 2, 3, 4, 9].map(delaiReprise)).toEqual([5, 10, 20, 30, 30]);
  });

  it("reconnaît l'API injoignable, pas les autres refus", () => {
    expect(estCoupure({ ok: false, code: "API_INJOIGNABLE" })).toBe(true);
    expect(estCoupure({ ok: false, code: "MODIFICATION_CONCURRENTE" })).toBe(false);
    expect(estCoupure({ ok: true })).toBe(false);
  });

  it("renvoie la même saisie après le compte à rebours, puis répond une seule fois", async () => {
    const surReponse = vi.fn();
    const envoi = vi
      .fn<() => Promise<R>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: false, code: "API_INJOIGNABLE" })
      .mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() => useEnvoiRepris<R>(surReponse));

    act(() => result.current.envoyer(envoi));
    await vider();
    expect(result.current.coupure).toEqual({ echecs: 1, restant: 5 });
    expect(surReponse).not.toHaveBeenCalled();

    await attendre(4);
    expect(result.current.coupure).toEqual({ echecs: 1, restant: 1 });
    expect(envoi).toHaveBeenCalledTimes(1);
    await attendre(1);
    expect(envoi).toHaveBeenCalledTimes(2);
    expect(result.current.coupure).toEqual({ echecs: 2, restant: 10 });

    // Retour du réseau : nouvelle tentative sans attendre.
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await vider();
    expect(envoi).toHaveBeenCalledTimes(3);
    expect(result.current.coupure).toBeUndefined();
    expect(surReponse).toHaveBeenCalledExactlyOnceWith({ ok: true }, true);
  });

  it("n'envoie plus rien une fois l'envoi abandonné", async () => {
    const envoi = vi
      .fn<() => Promise<R>>()
      .mockResolvedValue({ ok: false, code: "API_INJOIGNABLE" });
    const { result } = renderHook(() => useEnvoiRepris<R>(vi.fn()));
    act(() => result.current.envoyer(envoi));
    await vider();
    act(() => result.current.abandonner());
    await attendre(60);
    expect(envoi).toHaveBeenCalledTimes(1);
    expect(result.current.coupure).toBeUndefined();
  });

  it("transmet tout de suite une réponse sans coupure", async () => {
    const surReponse = vi.fn();
    const { result } = renderHook(() => useEnvoiRepris<R>(surReponse));
    act(() => result.current.envoyer(() => Promise.resolve({ ok: false, code: "X" })));
    await vider();
    expect(surReponse).toHaveBeenCalledWith({ ok: false, code: "X" }, false);
    expect(result.current.coupure).toBeUndefined();
  });
});
