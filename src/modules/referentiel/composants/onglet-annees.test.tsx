import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { AnneeVue, SemestreVue, SessionVue, StatutAnnee } from "../types";
import { OngletAnnees } from "./onglet-annees";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const changerStatutAnnee = vi.fn();
vi.mock("../actions", () => ({
  changerStatutAnnee: (...args: unknown[]) => changerStatutAnnee(...args),
}));

function annee(statut: StatutAnnee): AnneeVue {
  return { id: 2, code: "2026-2027", dateDebut: "2026-09-01", dateFin: "2027-07-31", statut };
}

const SEMESTRES: SemestreVue[] = [{ id: 201, anneeId: 2, libelle: "Semestre 1", rang: 1 }];
const SESSIONS: SessionVue[] = [
  { id: 211, anneeId: 2, type: "NORMALE", dateDebut: "2027-01-10", dateFin: "2027-01-24" },
];

function afficher(statut: StatutAnnee) {
  const choisie = annee(statut);
  render(
    <OngletAnnees
      annees={[choisie]}
      anneeChoisie={choisie}
      semestres={SEMESTRES}
      sessions={SESSIONS}
      onChoisirAnnee={() => {}}
      onNouvelleAnnee={() => {}}
      onAjouterSemestre={() => {}}
      onAjouterSession={() => {}}
    />,
  );
}

describe("OngletAnnees", () => {
  it("demande une confirmation avant de clôturer l'année", async () => {
    changerStatutAnnee.mockResolvedValue({ ok: true });
    // Étant donné une année ouverte
    afficher("OUVERTE");
    // Quand on demande la clôture
    await userEvent.click(screen.getByRole("button", { name: /Clôturer l.année/ }));
    // Alors rien n'est envoyé avant la confirmation
    const confirmation = await screen.findByRole("alertdialog");
    expect(confirmation).toHaveTextContent("ne pourra pas être rouverte");
    expect(changerStatutAnnee).not.toHaveBeenCalled();
    // Puis la confirmation envoie la transition
    await userEvent.click(within(confirmation).getByRole("button", { name: /Clôturer l.année/ }));
    expect(changerStatutAnnee).toHaveBeenCalledWith(2, "cloture");
  });

  it("ouvre une année en préparation sans confirmation", async () => {
    changerStatutAnnee.mockClear();
    changerStatutAnnee.mockResolvedValue({ ok: true });
    afficher("EN_PREPARATION");
    await userEvent.click(screen.getByRole("button", { name: /Ouvrir l.année/ }));
    expect(changerStatutAnnee).toHaveBeenCalledWith(2, "ouverture");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("propose les ajouts tant que l'année est ouverte", () => {
    afficher("OUVERTE");
    expect(screen.getByRole("button", { name: /Ajouter un semestre/ })).toBeInTheDocument();
    // La session normale existe : seule la session de rattrapage reste à ajouter.
    expect(screen.getByRole("button", { name: /Ajouter une session/ })).toBeInTheDocument();
  });

  it("n'offre plus d'ajout pour une année clôturée", () => {
    afficher("CLOTUREE");
    expect(screen.queryByRole("button", { name: /Ajouter un semestre/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ajouter une session/ })).not.toBeInTheDocument();
    expect(screen.getByText(/ne changent plus/)).toBeInTheDocument();
    // L'archivage reste possible.
    expect(screen.getByRole("button", { name: /Archiver l.année/ })).toBeInTheDocument();
  });
});
