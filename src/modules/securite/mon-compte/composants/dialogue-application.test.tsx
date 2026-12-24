import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DialogueApplication } from "./dialogue-application";

// input-otp mesure son champ et cherche les gestionnaires de mots de passe à l'écran :
// jsdom n'a ni ResizeObserver ni document.elementFromPoint.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
document.elementFromPoint = () => null;

const demarrerChangementApplication = vi.fn();
const confirmerChangementApplication = vi.fn();
const demarrerActivationApplication = vi.fn();
vi.mock("../actions", () => ({
  demarrerActivationApplication: () => demarrerActivationApplication(),
  demarrerChangementApplication: (code: string) => demarrerChangementApplication(code),
  confirmerChangementApplication: (code: string) => confirmerChangementApplication(code),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast }));

const NOUVELLE = {
  enrolement: {
    secret: "KRSXG5CTMVRXEZLU",
    uri: "otpauth://totp/D%C3%A9lib%C3%A9ra%20(EF):awa.exemple%40ecole-fictive.cm?secret=KRSXG5CTMVRXEZLU",
  },
  qrCode: "data:image/png;base64,iVBORw0KGgo=",
};

beforeEach(() => {
  demarrerChangementApplication.mockReset();
  confirmerChangementApplication.mockReset();
  demarrerActivationApplication.mockReset();
  toast.success.mockReset();
});

async function passerLEtapeActuelle() {
  await userEvent.click(screen.getByRole("button", { name: "Changer d’application" }));
  await userEvent.type(screen.getByLabelText("Code de l’application actuelle"), "123456");
  await userEvent.click(screen.getByRole("button", { name: "Continuer" }));
}

describe("DialogueApplication", () => {
  it("demande le code actuel, montre la nouvelle application, puis la confirme", async () => {
    // Étant donné une API qui accepte le code actuel puis celui de la nouvelle application
    demarrerChangementApplication.mockResolvedValue({ nouvelle: NOUVELLE });
    confirmerChangementApplication.mockResolvedValue({ succes: true });
    render(<DialogueApplication />);
    // Quand on saisit le code de l'application actuelle
    await passerLEtapeActuelle();
    // Alors le QR code et la clé de la nouvelle application s'affichent
    expect(demarrerChangementApplication).toHaveBeenCalledWith("123456");
    expect(
      await screen.findByAltText("QR code à scanner avec votre application d’authentification"),
    ).toBeInTheDocument();
    expect(screen.getByText("KRSX G5CT MVRX EZLU")).toBeInTheDocument();
    // Quand on saisit le code de la nouvelle application
    await userEvent.type(
      screen.getByLabelText("Code affiché par la nouvelle application"),
      "654321",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la nouvelle application" }),
    );
    // Alors elle est confirmée, la boîte se ferme et une notification s'affiche
    expect(confirmerChangementApplication).toHaveBeenCalledWith("654321");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Changer d’application" })).toBeNull(),
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Nouvelle application enregistrée",
      expect.anything(),
    );
  });

  it("affiche un code actuel refusé sous le champ, sans passer à la suite", async () => {
    demarrerChangementApplication.mockResolvedValue({
      erreurs: { code: "Code incorrect ou expiré." },
    });
    render(<DialogueApplication />);
    await passerLEtapeActuelle();
    expect(await screen.findByText("Code incorrect ou expiré.")).toBeInTheDocument();
    expect(screen.getByLabelText("Code de l’application actuelle")).toBeInTheDocument();
  });

  it("revient au code actuel quand la demande n'est plus valable (ENROLEMENT_NON_DEMARRE)", async () => {
    // Étant donné une demande oubliée par l'API entre les deux étapes
    demarrerChangementApplication.mockResolvedValue({ nouvelle: NOUVELLE });
    confirmerChangementApplication.mockResolvedValue({
      message:
        "La demande n’est plus valable. Recommencez avec un code de votre application actuelle.",
      recommencer: true,
    });
    render(<DialogueApplication />);
    await passerLEtapeActuelle();
    await userEvent.type(
      await screen.findByLabelText("Code affiché par la nouvelle application"),
      "654321",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la nouvelle application" }),
    );
    // Alors le message s'affiche et l'on repart du code de l'application actuelle
    expect(await screen.findByText(/La demande n’est plus valable/)).toBeInTheDocument();
    expect(screen.getByLabelText("Code de l’application actuelle")).toBeInTheDocument();
    expect(screen.queryByAltText(/QR code/)).toBeNull();
  });
});

describe("DialogueApplication (activation, décision 0038)", () => {
  it("montre le QR code sans code préalable, puis confirme avec un code de l'application", async () => {
    demarrerActivationApplication.mockResolvedValue({ nouvelle: NOUVELLE });
    confirmerChangementApplication.mockResolvedValue({ succes: true });
    render(<DialogueApplication activation />);

    await userEvent.click(screen.getByRole("button", { name: "Activer une application" }));
    await userEvent.click(screen.getByRole("button", { name: "Afficher le QR code" }));

    expect(demarrerActivationApplication).toHaveBeenCalled();
    expect(
      await screen.findByAltText("QR code à scanner avec votre application d’authentification"),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Code affiché par l’application"), "654321");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l’application" }));

    expect(confirmerChangementApplication).toHaveBeenCalledWith("654321");
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Application enregistrée", expect.anything()),
    );
  });
});
