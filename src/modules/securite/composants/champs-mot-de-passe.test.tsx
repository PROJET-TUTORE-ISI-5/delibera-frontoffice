import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ChampsNouveauMotDePasse } from "./champs-mot-de-passe";

function afficher() {
  render(
    <form>
      <ChampsNouveauMotDePasse libelleBouton="Enregistrer le mot de passe" />
    </form>,
  );
  return {
    motDePasse: screen.getByLabelText(/Nouveau mot de passe/),
    confirmation: screen.getByLabelText(/Confirmer le mot de passe/),
    bouton: screen.getByRole("button", { name: "Enregistrer le mot de passe" }),
  };
}

describe("ChampsNouveauMotDePasse", () => {
  it("garde le bouton désactivé tant que le mot de passe n'est pas robuste", async () => {
    // Étant donné le formulaire
    const { motDePasse, confirmation, bouton } = afficher();
    // Quand on saisit deux fois un mot de passe trop simple
    await userEvent.type(motDePasse, "abcdefghij");
    await userEvent.type(confirmation, "abcdefghij");
    // Alors l'envoi reste impossible
    expect(bouton).toBeDisabled();
  });

  it("signale une confirmation différente", async () => {
    const { motDePasse, confirmation, bouton } = afficher();
    await userEvent.type(motDePasse, "Abcdefghij7");
    await userEvent.type(confirmation, "Abcdefghij8");
    expect(screen.getByText("Les deux mots de passe ne correspondent pas.")).toBeInTheDocument();
    expect(bouton).toBeDisabled();
  });

  it("permet l'envoi d'un mot de passe robuste confirmé", async () => {
    const { motDePasse, confirmation, bouton } = afficher();
    await userEvent.type(motDePasse, "Abcdefghij7");
    await userEvent.type(confirmation, "Abcdefghij7");
    expect(bouton).toBeEnabled();
  });
});
