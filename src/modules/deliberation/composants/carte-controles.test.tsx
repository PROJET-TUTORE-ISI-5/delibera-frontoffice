import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ControlesDeliberation } from "../types";
import { CarteControles } from "./carte-controles";

const controles: ControlesDeliberation = {
  deliberationId: 1,
  statut: "EN_SEANCE",
  etape: "CLOTURE",
  pret: false,
  controles: [
    { code: "JURY_INACTIF", gravite: "BLOQUANT", satisfait: false, nombre: 1, message: "" },
    { code: "DOSSIERS_EN_ATTENTE", gravite: "BLOQUANT", satisfait: true, nombre: 0, message: "" },
    {
      code: "DECISIONS_ECARTEES",
      gravite: "AVERTISSEMENT",
      satisfait: false,
      nombre: 2,
      message: "",
    },
  ],
};

describe("CarteControles", () => {
  it("liste les contrôles de l'étape, avec le nombre d'éléments en cause", () => {
    render(<CarteControles controles={controles} />);
    expect(screen.getByRole("heading", { name: "Prêt à clôturer ?" })).toBeInTheDocument();
    expect(screen.getByText("Pas encore prêt")).toBeInTheDocument();
    expect(
      screen.getByText("Tous les membres du jury ont un compte actif (1)"),
    ).toBeInTheDocument();
    expect(screen.getByText(/remplacez ce membre/)).toBeInTheDocument();
    expect(screen.getByText(/À vérifier, sans bloquer/)).toBeInTheDocument();
  });

  it("ne montre rien une fois les résultats publiés", () => {
    const { container } = render(
      <CarteControles controles={{ ...controles, etape: null, controles: [] }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
