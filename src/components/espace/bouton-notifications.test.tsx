import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BoutonNotifications } from "./bouton-notifications";

describe("BoutonNotifications", () => {
  it("est un bouton accessible au clavier, avec un intitulé", () => {
    // Étant donné le bouton sans notification non lue
    render(<BoutonNotifications />);
    // Alors il est repérable par son rôle et son intitulé
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });

  it("ne montre aucune pastille tant qu'aucune notification n'est marquée non lue", () => {
    // Étant donné le bouton sans prop aNonLu
    const { container } = render(<BoutonNotifications />);
    // Alors la pastille est absente
    expect(container.querySelector('[data-slot="badge-non-lu"]')).not.toBeInTheDocument();
  });

  it("montre une pastille quand aNonLu est vrai", () => {
    // Étant donné le bouton avec aNonLu à vrai
    const { container } = render(<BoutonNotifications aNonLu />);
    // Alors la pastille apparaît
    expect(container.querySelector('[data-slot="badge-non-lu"]')).toBeInTheDocument();
  });
});
