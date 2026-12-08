import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DialogueNouvelleEcole } from "./dialogue-nouvelle-ecole";

// Radix et cmdk mesurent leurs contrôles : jsdom n'a ni ResizeObserver ni scrollIntoView.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const creerEcole = vi.fn();
vi.mock("../actions", () => ({ creerEcole: (...args: unknown[]) => creerEcole(...args) }));

async function remplirEtape1() {
  await userEvent.type(screen.getByLabelText(/^Code/), "eco");
  await userEvent.type(screen.getByLabelText(/^Sigle/), "ECO");
  await userEvent.type(screen.getByLabelText(/Nom de l’école/), "École d’exemple");
}

async function remplirEtape2() {
  await userEvent.type(screen.getByLabelText(/Prénom/), "Awa");
  await userEvent.type(screen.getByLabelText(/^Nom/), "Fictive");
  await userEvent.type(screen.getByLabelText(/Adresse e-mail/), "admin@eco.exemple.test");
}

describe("DialogueNouvelleEcole", () => {
  it("garde l'étape 1 tant qu'elle n'est pas valide", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Suivant" }));
    expect(await screen.findByText("De 2 à 20 lettres, chiffres, - ou _.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Adresse e-mail/)).not.toBeInTheDocument();
  });

  it("garde le logo désactivé en attendant le stockage des documents (M8)", () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    expect(
      screen.getByText(/Disponible avec le stockage des documents \(M8\)/),
    ).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeDisabled();
  });

  it("met le code en majuscules et propose Africa/Douala par défaut", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await userEvent.type(screen.getByLabelText(/^Code/), "eco");
    expect(screen.getByLabelText(/^Code/)).toHaveValue("ECO");
    expect(screen.getByRole("combobox", { name: /Fuseau horaire/ })).toHaveTextContent(
      "Africa/Douala",
    );
  });

  it("revient à l'étape 1 quand l'API refuse le code, avec l'erreur sous le champ", async () => {
    creerEcole.mockResolvedValue({
      ok: false,
      message: "Ce code est déjà utilisé par une autre école.",
      erreurs: { code: "Ce code est déjà utilisé par une autre école." },
    });
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await remplirEtape1();
    await userEvent.click(screen.getByRole("button", { name: "Suivant" }));
    await remplirEtape2();
    await userEvent.click(screen.getByRole("button", { name: "Créer l’école" }));

    expect(creerEcole).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "ECO",
        administrateur: { prenom: "Awa", nom: "Fictive", email: "admin@eco.exemple.test" },
      }),
    );
    expect(await screen.findByLabelText(/^Code/)).toBeInTheDocument();
    expect(
      screen.getAllByText("Ce code est déjà utilisé par une autre école.").length,
    ).toBeGreaterThan(0);
  });
});
