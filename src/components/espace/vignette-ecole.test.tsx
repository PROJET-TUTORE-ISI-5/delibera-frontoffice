import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VignetteEcole } from "./vignette-ecole";

describe("VignetteEcole", () => {
  it("affiche le sigle de l'école quand il n'y a pas de logo", () => {
    // Étant donné une école sans logo
    render(<VignetteEcole code="SJI" />);
    // Quand elle se dessine
    // Alors le sigle est visible et l'icône de repli le remplace
    expect(screen.getByText("SJI")).toBeInTheDocument();
  });

  it("affiche le logo de l'école à la place de l'icône de repli quand il existe", () => {
    // Étant donné une école avec un logo
    const { container } = render(
      <VignetteEcole code="SJI" logo="/app/api/v1/ecoles/courante/logo" />,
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
