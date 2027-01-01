import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adresseDeLEcole, SelecteurEcole } from "./selecteur-ecole";

const changerEcole = vi.fn();
const toastErreur = vi.fn();
vi.mock("@/modules/securite/ecole-active", () => ({
  changerEcole: (...a: unknown[]) => changerEcole(...a),
}));
vi.mock("@/components/ui/toast", () => ({
  toast: { success: vi.fn(), error: (...a: unknown[]) => toastErreur(...a) },
}));

const SJI = { id: 1, code: "EFI", nom: "École fictive I" };
const SJM = { id: 2, code: "EFM", nom: "École fictive M" };

describe("SelecteurEcole", () => {
  beforeEach(() => {
    changerEcole.mockReset();
    toastErreur.mockReset();
  });

  it("garde la simple vignette pour un compte d'une seule école", () => {
    render(<SelecteurEcole ecole={SJI} autres={[]} />);
    expect(screen.getByText("EFI")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("ouvre une autre école du compte depuis la barre (décision 0044)", async () => {
    // Étant donné un compte rattaché à deux écoles
    changerEcole.mockResolvedValue(undefined);
    render(<SelecteurEcole ecole={SJI} autres={[SJM]} />);
    // Quand il choisit l'autre école
    await userEvent.click(screen.getByRole("button", { name: /Changer d’école/ }));
    expect(screen.getByRole("menuitem", { name: /EFI · École fictive I/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(screen.getByRole("menuitem", { name: /EFM · École fictive M/ }));
    // Alors la session passe sur cette école
    expect(changerEcole).toHaveBeenCalledWith(2);
  });

  it("conduit à l'adresse de l'autre école quand elle en a une (décision 0053)", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    try {
      render(
        <SelecteurEcole ecole={SJI} autres={[{ ...SJM, adresse: "https://efm.delibera.space" }]} />,
      );
      await userEvent.click(screen.getByRole("button", { name: /Changer d’école/ }));
      await userEvent.click(screen.getByRole("menuitem", { name: /EFM/ }));
      expect(assign).toHaveBeenCalledWith(adresseDeLEcole("https://efm.delibera.space"));
      expect(changerEcole).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("met l'accueil de l'école sous le chemin du client web", () => {
    expect(adresseDeLEcole("https://efm.delibera.space")).toBe(
      `https://efm.delibera.space${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`,
    );
  });

  it("signale l'échec du changement", async () => {
    changerEcole.mockResolvedValue({ message: "Cette école n’est plus accessible." });
    render(<SelecteurEcole ecole={SJI} autres={[SJM]} />);
    await userEvent.click(screen.getByRole("button", { name: /Changer d’école/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: /EFM/ }));
    await vi.waitFor(() =>
      expect(toastErreur).toHaveBeenCalledWith("Cette école n’est plus accessible."),
    );
  });
});
