import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OPTIONS_FICTIVES } from "../fictif";
import { DialogueCompte } from "./dialogue-compte";

// Radix mesure certains contrôles (case à cocher) : jsdom n'a pas ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const enregistrerCompte = vi.fn();
vi.mock("../actions", () => ({
  enregistrerCompte: (...args: unknown[]) => enregistrerCompte(...args),
}));

describe("DialogueCompte", () => {
  it("n'envoie rien tant que le rôle n'est pas choisi", async () => {
    // Étant donné le formulaire de création rempli sans choisir de rôle
    render(<DialogueCompte options={OPTIONS_FICTIVES} onFermer={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Prénom/), "Awa");
    await userEvent.type(screen.getByLabelText(/^Nom/), "Fictive");
    await userEvent.type(screen.getByLabelText(/Adresse e-mail/), "a.fictive@exemple.test");
    // Quand on crée le compte
    await userEvent.click(screen.getByRole("button", { name: "Créer le compte" }));
    // Alors l'erreur s'affiche sous le rôle et la Server Function n'est pas appelée
    expect(await screen.findByText("Choisissez un rôle.")).toBeInTheDocument();
    expect(enregistrerCompte).not.toHaveBeenCalled();
  });

  it("garde l'adresse en lecture seule lors d'une modification", () => {
    render(
      <DialogueCompte
        options={OPTIONS_FICTIVES}
        onFermer={() => {}}
        compte={{
          id: 4,
          prenom: "Aline",
          nom: "Ewane",
          email: "a.ewane@exemple.test",
          statut: "ACTIF",
          affectations: [],
        }}
      />,
    );
    expect(screen.getByLabelText(/Adresse e-mail/)).toBeDisabled();
    expect(screen.queryByLabelText(/Envoyer le lien/)).not.toBeInTheDocument();
  });
});
