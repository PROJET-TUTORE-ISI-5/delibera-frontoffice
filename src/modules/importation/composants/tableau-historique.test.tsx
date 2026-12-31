import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ImportVue, PageImports } from "../types";
import { TableauHistorique } from "./tableau-historique";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const IMPORT: ImportVue = {
  id: 7,
  type: "MAQUETTE",
  nomFichier: "maquette-fictive.xlsx",
  anneeId: 2,
  statut: "VALIDE",
  dateImport: "2026-12-24T14:27:00",
  dateValidation: "2026-12-24T14:28:00",
  expireLe: null,
  nbLignes: 133,
  nbImportees: 133,
  nbExclues: 0,
  nbAnomalies: 0,
  nbCorrections: 0,
};

/** Page telle que l'API la renvoie : Page de Spring Data, compteurs à la racine. */
function pageApi(totalElements: number, totalPages: number, number = 0): PageImports {
  return { content: [IMPORT], size: 20, number, totalElements, totalPages };
}

describe("TableauHistorique", () => {
  it("lit les compteurs à la racine de la page de l'API", () => {
    render(<TableauHistorique page={1} donnees={pageApi(42, 3)} fuseau="Africa/Douala" />);

    expect(screen.getByText("maquette-fictive.xlsx")).toBeInTheDocument();
    expect(screen.getByText("42 imports")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Page suivante" })).toHaveAttribute(
      "href",
      expect.stringContaining("page=2"),
    );
    expect(screen.queryByRole("link", { name: "Page précédente" })).not.toBeInTheDocument();
  });

  it("n'offre pas de page suivante sur la dernière page", () => {
    render(<TableauHistorique page={3} donnees={pageApi(42, 3, 2)} fuseau="Africa/Douala" />);

    expect(screen.queryByRole("link", { name: "Page suivante" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Page précédente" })).toBeInTheDocument();
  });
});
