import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { EcoleCouranteReponse } from "../types";
import { OngletEcole } from "./onglet-ecole";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const parametrerEcole = vi.fn();
vi.mock("../actions", () => ({
  parametrerEcole: (...args: unknown[]) => parametrerEcole(...args),
}));

const ECOLE: EcoleCouranteReponse = {
  code: "ECO",
  nom: "École d’exemple",
  sigle: "ECO",
  fuseauHoraire: "Africa/Douala",
  doubleAuthentification: false,
  logo: false,
  nombreComptesActifs: 42,
};

describe("OngletEcole", () => {
  it("propose de déposer le logo, et l'aperçu montre le sigle à défaut", () => {
    render(<OngletEcole ecole={ECOLE} />);
    expect(screen.getByText("Aucun logo : le sigle est affiché")).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).not.toBeDisabled();
    expect(screen.queryByRole("img", { name: /Logo de/ })).not.toBeInTheDocument();
  });

  it("montre le logo déposé, servi par le relais", () => {
    render(<OngletEcole ecole={{ ...ECOLE, logo: true }} />);
    expect(screen.getByRole("img", { name: "Logo de ECO" })).toHaveAttribute(
      "src",
      "/app/api/v1/ecoles/courante/logo",
    );
    expect(screen.getByRole("button", { name: "Retirer" })).toBeInTheDocument();
  });

  it("montre le code sans permettre de le modifier", () => {
    render(<OngletEcole ecole={ECOLE} />);
    expect(screen.getByLabelText("Code")).toBeDisabled();
    expect(screen.getByText("Fixé par l’administrateur de la plateforme.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled();
  });

  it("fait confirmer la double authentification en citant le nombre de comptes concernés", async () => {
    parametrerEcole.mockResolvedValue({ ok: true });
    render(<OngletEcole ecole={ECOLE} />);
    await userEvent.click(
      screen.getByRole("switch", { name: "Exiger une application d’authentification" }),
    );
    const dialogue = await screen.findByRole("alertdialog");
    expect(dialogue).toHaveTextContent(
      "Les 42 comptes actifs de l’école devront utiliser une application",
    );
    await userEvent.click(within(dialogue).getByRole("button", { name: "Exiger une application" }));
    expect(
      screen.getByRole("switch", { name: "Exiger une application d’authentification" }),
    ).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(parametrerEcole).toHaveBeenCalledWith({ doubleAuthentification: true });
  });

  it("laisse la double authentification inchangée si l'on renonce", async () => {
    render(<OngletEcole ecole={ECOLE} />);
    await userEvent.click(
      screen.getByRole("switch", { name: "Exiger une application d’authentification" }),
    );
    const dialogue = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialogue).getByRole("button", { name: "Annuler" }));
    expect(
      screen.getByRole("switch", { name: "Exiger une application d’authentification" }),
    ).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled();
  });

  it("n'envoie que le sigle modifié et place le refus de l'API sous le sigle", async () => {
    parametrerEcole.mockResolvedValue({
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: { sigle: "Ce sigle n’est pas valide." },
    });
    render(<OngletEcole ecole={ECOLE} />);
    const sigle = screen.getByLabelText(/Sigle/);
    await userEvent.clear(sigle);
    await userEvent.type(sigle, "EDX");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(parametrerEcole).toHaveBeenCalledWith({ sigle: "EDX" });
    expect(await screen.findByText("Ce sigle n’est pas valide.")).toBeInTheDocument();
    expect(sigle).toHaveAttribute("aria-invalid", "true");
  });
});
