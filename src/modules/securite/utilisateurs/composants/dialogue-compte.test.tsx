import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OPTIONS_FICTIVES } from "../fictif";
import type { CompteDetail } from "../types";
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

const FICHE: CompteDetail = {
  id: 4,
  prenom: "Aline",
  nom: "Ewane",
  email: "a.ewane@exemple.test",
  statut: "ACTIF",
  creeLe: "2025-09-02T09:00:00Z",
  derniereConnexion: null,
  nbEchecs: 0,
  verrouilleJusqua: null,
  sessionsOuvertes: 0,
  doubleAuthentificationExigee: true,
  totpEnregistreLe: null,
  affectations: [
    {
      id: 301,
      roleId: 2,
      roleCode: "GESTIONNAIRE",
      roleLibelle: "Gestionnaire académique",
      typePerimetre: "ECOLE",
      perimetreId: null,
      perimetreLibelle: "École d'exemple",
      dateDebut: "2025-09-01",
      dateFin: null,
      valide: true,
    },
  ],
  jurys: [],
};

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
    render(<DialogueCompte options={OPTIONS_FICTIVES} onFermer={() => {}} compte={FICHE} />);
    expect(screen.getByLabelText(/Adresse e-mail/)).toBeDisabled();
  });

  it("reprend les rôles de la fiche et renvoie l'identifiant de chaque affectation", async () => {
    // Étant donné un compte qui a un rôle sur toute l'école
    enregistrerCompte.mockResolvedValue({ ok: true });
    render(<DialogueCompte options={OPTIONS_FICTIVES} onFermer={() => {}} compte={FICHE} />);
    expect(screen.getByLabelText("Rôle 1")).toHaveTextContent("Gestionnaire académique");
    // Quand on enregistre sans rien changer
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    // Alors la Server Function reçoit l'affectation existante, avec son identifiant
    expect(enregistrerCompte).toHaveBeenCalledWith(
      4,
      expect.objectContaining({
        affectations: [expect.objectContaining({ affectationId: "301", roleId: "2" })],
      }),
    );
  });

  it("affiche un refus de l'API sous le champ de la ligne concernée", async () => {
    // Étant donné une API qui refuse le rôle de la première ligne
    const refus = "Ce rôle ne peut pas être attribué à ce compte.";
    enregistrerCompte.mockResolvedValue({
      ok: false,
      message: refus,
      erreurs: { "affectations.0.roleId": refus },
    });
    render(<DialogueCompte options={OPTIONS_FICTIVES} onFermer={() => {}} compte={FICHE} />);
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    // Alors le message apparaît en tête du formulaire et sous le rôle
    expect(await screen.findAllByText(refus)).toHaveLength(2);
  });
});
