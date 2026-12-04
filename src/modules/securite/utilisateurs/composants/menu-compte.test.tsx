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
    affectations: [],
    ...partiel,
  };
}

async function ouvrir(c: CompteResume, moiId = 0) {
  const onAction = vi.fn();
  render(<MenuCompte compte={c} moiId={moiId} fuseau="Africa/Douala" onAction={onAction} />);
  await userEvent.click(screen.getByRole("button", { name: /Actions sur le compte/ }));
  return onAction;
}

describe("MenuCompte", () => {
  it("propose le déverrouillage et la réinitialisation pour un compte verrouillé", async () => {
    // Étant donné un compte verrouillé jusqu'à 10 h 47 (heure de Douala)
    const onAction = await ouvrir(
      compte({ statut: "VERROUILLE", verrouilleJusqua: "2026-12-05T09:47:00Z" }),
    );
    // Alors le menu le dit et propose les actions du verrouillage
    expect(screen.getByText(/verrouillé jusqu’à 10:47/)).toBeInTheDocument();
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
});
