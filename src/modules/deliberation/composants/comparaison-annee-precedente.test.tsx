import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { SyntheseDeliberation } from "../types";
import { ComparaisonAnneePrecedente, taux } from "./comparaison-annee-precedente";

const synthese: SyntheseDeliberation = {
  deliberationId: 2,
  statut: "EN_SEANCE",
  inscrits: 10,
  situations: 10,
  parResultat: { ADMIS: 6, AJOURNE: 4 },
  decisionsJury: 0,
  relevements: 0,
  enAttente: [],
  sansSituation: [],
  validable: true,
  anneePrecedente: {
    deliberationId: 1,
    anneeCode: "2025-2026",
    situations: 20,
    parResultat: { ADMIS: 16, AJOURNE: 4 },
  },
};

describe("ComparaisonAnneePrecedente", () => {
  it("compare la part de chaque résultat et l'écart en points", () => {
    render(<ComparaisonAnneePrecedente synthese={synthese} />);
    expect(screen.getByRole("heading", { name: "Comparaison avec 2025-2026" })).toBeInTheDocument();
    const admis = screen.getByRole("row", { name: /Admis/ });
    expect(admis).toHaveTextContent("60 %");
    expect(admis).toHaveTextContent("80 %");
    expect(admis).toHaveTextContent("-20 pt");
    expect(screen.getByRole("row", { name: /Ajourné/ })).toHaveTextContent("+20 pt");
  });

  it("ne montre rien sans délibération N-1", () => {
    const { container } = render(
      <ComparaisonAnneePrecedente synthese={{ ...synthese, anneePrecedente: null }} />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(taux(3, 0)).toBe(0);
  });
});
