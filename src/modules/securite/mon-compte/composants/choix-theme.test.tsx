import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { CLE_THEME } from "@/lib/theme/theme";

import { ChoixTheme } from "./choix-theme";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("ChoixTheme", () => {
  it("coche « Système » par défaut", () => {
    render(<ChoixTheme />);
    expect(screen.getByRole("radiogroup", { name: "Thème" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Système/ })).toBeChecked();
  });

  it("applique et retient le thème choisi", async () => {
    // Quand l'utilisateur choisit « Sombre »
    render(<ChoixTheme />);
    await userEvent.click(screen.getByRole("radio", { name: /Sombre/ }));

    // Alors la page passe en sombre et le choix est retenu dans le navigateur
    expect(screen.getByRole("radio", { name: /Sombre/ })).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem(CLE_THEME)).toBe("sombre");

    // Puis « Clair », en cliquant sur le libellé
    await userEvent.click(screen.getByText("Clair"));
    expect(screen.getByRole("radio", { name: /Clair/ })).toBeChecked();
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("reprend un choix déjà enregistré", () => {
    window.localStorage.setItem(CLE_THEME, "sombre");
    render(<ChoixTheme />);
    expect(screen.getByRole("radio", { name: /Sombre/ })).toBeChecked();
  });
});
