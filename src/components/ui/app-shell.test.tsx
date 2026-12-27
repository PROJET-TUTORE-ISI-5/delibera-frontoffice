import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./app-shell";
import { SidebarLayout } from "./sidebar";

/**
 * La zone principale défile seule. Elle doit être le bloc de positionnement de son contenu :
 * sinon un élément `absolute` (texte `sr-only` d'un en-tête de tableau, par exemple) se place
 * par rapport à la page, l'allonge et fait apparaître une seconde barre de défilement.
 */
describe("zone principale de la coquille", () => {
  it("positionne son contenu (AppShell)", () => {
    render(<AppShell>contenu</AppShell>);
    expect(screen.getByRole("main")).toHaveClass("relative", "overflow-y-auto");
  });

  it("positionne son contenu (SidebarLayout)", () => {
    render(<SidebarLayout sidebar={null}>contenu</SidebarLayout>);
    expect(screen.getByRole("main")).toHaveClass("relative", "overflow-y-auto");
  });
});
