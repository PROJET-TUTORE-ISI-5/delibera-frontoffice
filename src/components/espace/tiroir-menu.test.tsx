import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { TiroirMenu } from "./tiroir-menu";

describe("TiroirMenu (tablette en portrait)", () => {
  it("ouvre le menu par le bouton « Menu » et le ferme quand on suit un lien", async () => {
    render(
      <TiroirMenu>
        <a href="#suivi">Suivi de la délibération</a>
      </TiroirMenu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    const tiroir = await screen.findByRole("dialog", { name: "Menu" });
    expect(screen.getByRole("navigation", { name: "Menu principal" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Suivi de la délibération" }));
    await waitFor(() => expect(tiroir).not.toBeInTheDocument());
  });
});
