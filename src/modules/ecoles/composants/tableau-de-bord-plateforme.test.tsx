import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { UtilisationEcole, UtilisationPlateforme } from "../types";
import { TableauDeBordPlateforme } from "./tableau-de-bord-plateforme";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../actions", () => ({ creerEcole: vi.fn() }));

function ecole(
  id: number,
  code: string,
  statut: UtilisationEcole["statut"],
  total: number,
  deliberationsEnCours: number,
  connexionsParMois: number[],
): UtilisationEcole {
  return {
    id,
    code,
    nom: `École ${code}`,
    statut,
    comptes: { actifs: total, enAttenteActivation: 0, desactives: 0, total },
    deliberationsEnCours,
    connexionsParMois,
  };
}

const UTILISATION: UtilisationPlateforme = {
  ecolesParStatut: { ACTIVE: 2, SUSPENDUE: 1 },
  mois: ["2026-06", "2026-07"],
  ecoles: [
    ecole(1, "ECO", "ACTIVE", 27, 2, [40, 52]),
    ecole(2, "ISF", "ACTIVE", 31, 0, [12, 18]),
    ecole(3, "EDT", "SUSPENDUE", 4, 1, [3, 0]),
  ],
  sourcesEnAttente: ["Délibérations (M7)", "Documents (M8)"],
};

describe("TableauDeBordPlateforme", () => {
  it("résume les écoles par statut, les comptes et les délibérations en cours", () => {
    render(<TableauDeBordPlateforme utilisation={UTILISATION} />);
    expect(screen.getByText("Écoles actives")).toBeInTheDocument();
    expect(screen.getByText("ECO · ISF")).toBeInTheDocument();
    expect(screen.getByText("École suspendue")).toBeInTheDocument();
    expect(screen.getByText("62")).toBeInTheDocument();
    expect(screen.getByText("dont 4 dans l’école suspendue")).toBeInTheDocument();
    expect(screen.getByText("Délibérations en cours")).toBeInTheDocument();
  });

  it("rappelle qu'aucune donnée académique n'est montrée, et ce qui est compté à 0", () => {
    render(<TableauDeBordPlateforme utilisation={UTILISATION} />);
    const note = screen.getByRole("note");
    expect(within(note).getByText("Aucune donnée académique")).toBeInTheDocument();
    expect(note).toHaveTextContent("Délibérations (M7), Documents (M8)");
  });

  it("donne les connexions par mois dans un tableau lu par les lecteurs d'écran", () => {
    render(<TableauDeBordPlateforme utilisation={UTILISATION} />);
    const tableau = screen.getByRole("table", {
      name: "Connexions réussies par mois et par école",
    });
    expect(within(tableau).getByRole("columnheader", { name: "Juil." })).toBeInTheDocument();
    const ligne = within(tableau).getByRole("row", { name: /École ECO/ });
    expect(
      within(ligne)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["40", "52"]);
  });

  it("classe les écoles par nombre de comptes, chacune menant à sa fiche", () => {
    render(<TableauDeBordPlateforme utilisation={UTILISATION} />);
    expect(screen.getAllByRole("progressbar").map((p) => p.getAttribute("aria-label"))).toEqual([
      "Part des comptes de École ISF",
      "Part des comptes de École ECO",
      "Part des comptes de École EDT",
    ]);
    expect(screen.getByRole("link", { name: "École EDT (EDT) · suspendue" })).toHaveAttribute(
      "href",
      "/plateforme/ecoles/3",
    );
  });

  it("affiche un état vide tant qu'aucune école n'est cliente", () => {
    render(
      <TableauDeBordPlateforme
        utilisation={{ ...UTILISATION, ecolesParStatut: {}, ecoles: [], sourcesEnAttente: [] }}
      />,
    );
    expect(screen.getByText("Aucune école cliente")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
