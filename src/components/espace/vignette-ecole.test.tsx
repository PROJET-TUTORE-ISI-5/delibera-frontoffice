import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VignetteEcole } from "./vignette-ecole";

describe("VignetteEcole", () => {
  it("affiche le sigle de l'école quand il n'y a pas de logo", () => {
    // Étant donné une école sans logo
    const { container } = render(<VignetteEcole code="SJI" nom="Saint Jean Ingénieur" />);
    // Quand elle se dessine
    // Alors le sigle est visible et l'icône de repli le remplace
    expect(screen.getByText("SJI")).toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("donne le nom complet de l'école au survol et aux lecteurs d'écran", () => {
    // Étant donné une école dont la barre n'affiche que le sigle
    const { container } = render(<VignetteEcole code="SJI" nom="Saint Jean Ingénieur" />);
    // Alors le nom complet est en infobulle et lu par les lecteurs d'écran
    expect(container.firstElementChild).toHaveAttribute("title", "Saint Jean Ingénieur");
    expect(screen.getByText("Saint Jean Ingénieur")).toHaveClass("sr-only");
  });

  it("affiche le logo de l'école à la place de l'icône de repli quand il existe", () => {
    // Étant donné une école avec un logo
    const { container } = render(
      <VignetteEcole
        code="SJI"
        nom="Saint Jean Ingénieur"
        logo="/app/api/v1/ecoles/courante/logo"
      />,
    );
    // Alors l'image du logo remplace l'icône de repli, et le sigle reste affiché
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "/app/api/v1/ecoles/courante/logo",
    );
    expect(container.querySelector("svg")).not.toBeInTheDocument();
    expect(screen.getByText("SJI")).toBeInTheDocument();
  });
});
