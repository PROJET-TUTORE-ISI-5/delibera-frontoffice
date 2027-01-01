import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EcranActivationEtudiant, EcranConnexionEtudiant } from "./ecrans-acces";

vi.mock("../actions", () => ({ connecterEtudiant: vi.fn(), activerEtudiant: vi.fn() }));

describe("accès étudiant sur l'adresse d'une école (décision 0053 de l'API)", () => {
  it("remplit le code de l'école et commence au matricule", () => {
    render(<EcranConnexionEtudiant suite="/etudiant" codeEcole="EFI" />);
    expect(screen.getByRole("textbox", { name: /école/i })).toHaveValue("EFI");
    expect(screen.getByRole("textbox", { name: /matricule/i })).toHaveFocus();
  });

  it("laisse le code à saisir à l'adresse générale", () => {
    render(<EcranActivationEtudiant />);
    expect(screen.getByRole("textbox", { name: /école/i })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: /école/i })).toHaveFocus();
  });
});
