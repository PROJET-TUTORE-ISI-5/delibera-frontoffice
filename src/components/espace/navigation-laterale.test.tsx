import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ROUTES } from "@/lib/routes";

import { FournisseurModeMenu } from "./element-menu";
import { NavigationLaterale } from "./navigation-laterale";

vi.mock("next/navigation", () => ({ usePathname: () => "/deliberations/12" }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe("NavigationLaterale", () => {
  it("n'affiche que les entrées autorisées, groupées", () => {
    // Étant donné un utilisateur qui n'a accès qu'à l'accueil et aux délibérations
    render(<NavigationLaterale hrefs={[ROUTES.accueil, ROUTES.deliberations]} />);
    // Alors
    expect(screen.getByRole("link", { name: "Tableau de bord" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Délibérations" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Utilisateurs" })).not.toBeInTheDocument();
    expect(screen.queryByText("Administration")).not.toBeInTheDocument();
  });

  it("signale la page en cours, y compris sur une sous-page", () => {
    render(<NavigationLaterale hrefs={[ROUTES.accueil, ROUTES.deliberations]} />);
    expect(screen.getByRole("link", { name: "Délibérations" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Tableau de bord" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  describe("sur tablette (revue « Adaptation tablette »)", () => {
    const largeurInitiale = window.innerWidth;
    afterEach(() => {
      window.innerWidth = largeurInitiale;
    });

    it("de 1 024 à 1 279 px, la barre réduite donne le nom de chaque icône en infobulle", async () => {
      window.innerWidth = 1100;
      render(<NavigationLaterale hrefs={[ROUTES.accueil, ROUTES.deliberations]} />);
      await userEvent.tab();
      expect(screen.getByRole("link", { name: "Tableau de bord" })).toHaveFocus();
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Tableau de bord");
    });

    it("garde ses libellés sans infobulle dans le tiroir ou sur grand écran", async () => {
      window.innerWidth = 1100;
      const { unmount } = render(
        <FournisseurModeMenu mode="tiroir">
          <NavigationLaterale hrefs={[ROUTES.accueil]} />
        </FournisseurModeMenu>,
      );
      await userEvent.tab();
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
      unmount();

      window.innerWidth = 1440;
      render(<NavigationLaterale hrefs={[ROUTES.accueil]} />);
      await userEvent.tab();
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  });
});
