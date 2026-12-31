import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({
  lireClePushWeb: vi.fn(async () => ({ ok: true, valeur: "BAAA" })),
  inscrirePushWeb: vi.fn(),
  retirerPushWeb: vi.fn(),
}));

import { CartePushWeb } from "./composants/carte-push-web";
import { octetsDeCle, pushWebPossible, retirerALaDeconnexion } from "./navigateur";

describe("notifications du navigateur", () => {
  it("convertit la clé VAPID base64url en octets", () => {
    expect(Array.from(octetsDeCle("BP8_-w"))).toEqual([0x04, 0xff, 0x3f, 0xfb]);
  });

  it("explique quand le navigateur ne permet pas les notifications", async () => {
    // Étant donné un navigateur sans service worker ni Push API (jsdom)
    expect(pushWebPossible()).toBe(false);
    render(<CartePushWeb compteId={7} />);
    expect(
      await screen.findByText(/Ce navigateur ne permet pas les notifications/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("ne bloque pas la déconnexion sans abonnement", async () => {
    const retirer = vi.fn();
    await retirerALaDeconnexion(retirer);
    expect(retirer).not.toHaveBeenCalled();
  });
});
