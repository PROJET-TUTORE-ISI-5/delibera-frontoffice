import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DialogueMotDePasse } from "./dialogue-mot-de-passe";

const changerMonMotDePasse = vi.fn();
vi.mock("../actions", () => ({
  changerMonMotDePasse: (donnees: FormData) => changerMonMotDePasse(donnees),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast }));

beforeEach(() => {
  changerMonMotDePasse.mockReset();
  toast.success.mockReset();
});

async function ouvrirEtRemplir(actuel: string) {
  await userEvent.click(screen.getByRole("button", { name: "Changer le mot de passe" }));
  if (actuel) await userEvent.type(screen.getByLabelText(/^Mot de passe actuel/), actuel);
  await userEvent.type(screen.getByLabelText(/^Nouveau mot de passe/), "Nouveau2026Mdp");
  await userEvent.type(screen.getByLabelText(/^Confirmer le mot de passe/), "Nouveau2026Mdp");
}

describe("DialogueMotDePasse", () => {
  it("garde « Enregistrer » désactivé tant que le mot de passe actuel manque", async () => {
    // Étant donné la boîte ouverte, nouveau mot de passe robuste et confirmé
    render(<DialogueMotDePasse />);
    await ouvrirEtRemplir("");
    // Alors « Enregistrer » attend le mot de passe actuel
    const enregistrer = screen.getByRole("button", { name: "Enregistrer" });
    expect(enregistrer).toBeDisabled();
    // Quand on le saisit, le bouton s'active
    await userEvent.type(screen.getByLabelText(/^Mot de passe actuel/), "Ancien2026Mdp");
    expect(enregistrer).toBeEnabled();
    expect(
      screen.getByText("Vos autres sessions seront fermées ; celle-ci reste ouverte."),
    ).toBeInTheDocument();
  });

  it("envoie les trois champs, puis ferme la boîte et confirme par une notification", async () => {
    // Étant donné une API qui accepte le changement
    changerMonMotDePasse.mockResolvedValue({ succes: true });
    render(<DialogueMotDePasse />);
    await ouvrirEtRemplir("Ancien2026Mdp");
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    // Alors la Server Function reçoit les champs, la boîte se ferme et une notification s'affiche
    const donnees = changerMonMotDePasse.mock.calls[0]![0] as FormData;
    expect(Object.fromEntries(donnees)).toEqual({
      motDePasseActuel: "Ancien2026Mdp",
      motDePasse: "Nouveau2026Mdp",
      confirmation: "Nouveau2026Mdp",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Changer le mot de passe" })).toBeNull(),
    );
    expect(toast.success).toHaveBeenCalledWith("Mot de passe modifié", expect.anything());
  });

  it("affiche le refus du mot de passe actuel sous son champ et garde la boîte ouverte", async () => {
    // Étant donné une API qui refuse le mot de passe actuel
    changerMonMotDePasse.mockResolvedValue({
      erreurs: { motDePasseActuel: "Mot de passe actuel incorrect." },
    });
    render(<DialogueMotDePasse />);
    await ouvrirEtRemplir("Faux2026Mdp");
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    // Alors le message s'affiche et rien n'est confirmé
    expect(await screen.findByText("Mot de passe actuel incorrect.")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Changer le mot de passe" })).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
