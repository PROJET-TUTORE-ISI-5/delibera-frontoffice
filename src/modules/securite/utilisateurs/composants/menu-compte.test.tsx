import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { CompteResume } from "../types";
import { MenuCompte } from "./menu-compte";

function compte(partiel: Partial<CompteResume>): CompteResume {
  return {
    id: 3,
    prenom: "Clarisse",
    nom: "Fotso",
    email: "c.fotso@exemple.test",
    statut: "ACTIF",
    derniereConnexion: null,
    roles: [],
    ...partiel,
  };
}

async function ouvrir(c: CompteResume, moiId = 0) {
  const onAction = vi.fn();
  render(<MenuCompte compte={c} moiId={moiId} onAction={onAction} />);
  await userEvent.click(screen.getByRole("button", { name: /Actions sur le compte/ }));
  return onAction;
}

describe("MenuCompte", () => {
  it("propose le déverrouillage et la réinitialisation pour un compte verrouillé", async () => {
    // Étant donné un compte verrouillé (la fin du verrouillage est sur la fiche)
    const onAction = await ouvrir(compte({ statut: "VERROUILLE" }));
    // Alors le menu le dit et propose les actions du verrouillage
    expect(screen.getByText(/· verrouillé/)).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Réinitialiser la double/ })).toBeInTheDocument();
    // Quand on choisit « Déverrouiller »
    await userEvent.click(screen.getByRole("menuitem", { name: /Déverrouiller/ }));
    expect(onAction).toHaveBeenCalledWith("deverrouiller");
  });

  it("propose de renvoyer le lien à un compte en attente d'activation", async () => {
    await ouvrir(compte({ statut: "EN_ATTENTE_ACTIVATION" }));
    expect(screen.getByRole("menuitem", { name: /Renvoyer le lien/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Déverrouiller/ })).not.toBeInTheDocument();
  });

  it("propose la réactivation d'un compte désactivé, sans modification", async () => {
    await ouvrir(compte({ statut: "DESACTIVE" }));
    expect(screen.getByRole("menuitem", { name: /Réactiver/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Modifier/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Désactiver/ })).not.toBeInTheDocument();
  });

  it("ne propose pas de désactiver son propre compte", async () => {
    await ouvrir(compte({ id: 7 }), 7);
    expect(screen.queryByRole("menuitem", { name: /Désactiver/ })).not.toBeInTheDocument();
  });

  it("propose de renvoyer ou retirer une invitation en attente, pas de la désactiver", async () => {
    // Étant donné un compte d'une autre école invité ici (décision 0044)
    const onAction = await ouvrir(compte({ statut: "INVITATION_ENVOYEE", partage: true }));
    // Alors l'invitation se renvoie ou se retire
    expect(screen.getByRole("menuitem", { name: /Renvoyer l’invitation/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Désactiver/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Retirer de l’école/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: /Retirer l’invitation/ }));
    expect(onAction).toHaveBeenCalledWith("retirer");
  });

  it("propose de retirer de l'école un compte partagé avec une autre école", async () => {
    await ouvrir(compte({ partage: true }));
    expect(screen.getByRole("menuitem", { name: /Retirer de l’école/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Désactiver/ })).toBeInTheDocument();
  });

  it("ne propose pas le retrait pour un compte de cette seule école", async () => {
    await ouvrir(compte({ partage: false }));
    expect(screen.queryByRole("menuitem", { name: /Retirer/ })).not.toBeInTheDocument();
  });
});
