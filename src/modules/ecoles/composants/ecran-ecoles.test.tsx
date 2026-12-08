import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Ecole } from "../types";
import { EcranEcoles } from "./ecran-ecoles";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const suspendreEcole = vi.fn();
vi.mock("../actions", () => ({
  creerEcole: vi.fn(),
  reactiverEcole: vi.fn(),
  suspendreEcole: (...args: unknown[]) => suspendreEcole(...args),
}));

function ecole(id: number, code: string, nom: string, statut: Ecole["statut"]): Ecole {
  return {
    id,
    code,
    nom,
    sigle: code,
    statut,
    dateAdhesion: "2026-09-01",
    fuseauHoraire: "Africa/Douala",
    doubleAuthentification: statut === "ACTIVE",
  };
}

const ECOLES = [
  {
    ...ecole(1, "ECO", "École d’exemple", "ACTIVE"),
    comptes: { actifs: 42, enAttenteActivation: 3, desactives: 2, total: 47 },
  },
  ecole(3, "EDT", "École de test", "SUSPENDUE"),
];

describe("EcranEcoles", () => {
  it("affiche le nombre de comptes, ou un tiret si l'API ne le fournit pas", () => {
    render(<EcranEcoles ecoles={ECOLES} />);
    expect(screen.getByText("47")).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre de comptes indisponible")).toBeInTheDocument();
  });

  it("filtre les écoles suspendues", async () => {
    render(<EcranEcoles ecoles={ECOLES} />);
    await userEvent.click(screen.getByRole("radio", { name: "Suspendues (1)" }));
    expect(screen.queryByText(/École d’exemple/)).not.toBeInTheDocument();
    expect(screen.getByText(/École de test/)).toBeInTheDocument();
  });

  it("exige un motif avant de suspendre une école", async () => {
    render(<EcranEcoles ecoles={ECOLES} />);
    await userEvent.click(screen.getByRole("button", { name: "Actions sur l’école ECO" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Suspendre l’école" }));
    const dialogue = await screen.findByRole("dialog");
    await userEvent.click(within(dialogue).getByRole("button", { name: "Suspendre l’école" }));
    expect(
      await within(dialogue).findByText("Saisissez le motif de la suspension."),
    ).toBeInTheDocument();
    expect(suspendreEcole).not.toHaveBeenCalled();
  });

  it("ne propose que la réactivation pour une école suspendue", async () => {
    render(<EcranEcoles ecoles={ECOLES} />);
    await userEvent.click(screen.getByRole("button", { name: "Actions sur l’école EDT" }));
    expect(await screen.findByRole("menuitem", { name: "Réactiver l’école" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Suspendre l’école" })).not.toBeInTheDocument();
  });
});
