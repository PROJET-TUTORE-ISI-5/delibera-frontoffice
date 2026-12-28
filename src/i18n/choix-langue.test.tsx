import { describe, expect, it, vi } from "vitest";

import { enregistrerLangue } from "./choix-langue";

describe("enregistrerLangue", () => {
  it("retient la langue un an, sous le chemin de l'application, puis recharge la page", () => {
    const ecrire = vi.spyOn(document, "cookie", "set").mockImplementation(() => {});
    const recharger = vi.fn();

    enregistrerLangue("en", recharger);

    expect(ecrire).toHaveBeenCalledWith(
      "DELIBERA_LANGUE=en; path=/app; max-age=31536000; samesite=lax",
    );
    expect(recharger).toHaveBeenCalledOnce();
  });
});
