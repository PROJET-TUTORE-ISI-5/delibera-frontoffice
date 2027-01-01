import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ROUTES } from "@/lib/routes";

import { ChoixEcole } from "./choix-ecole";

describe("ChoixEcole (décision 0053 de l'API)", () => {
  it("conduit à l'adresse de chaque école, sous le chemin du client", () => {
    render(
      <ChoixEcole
        basePath=""
        ecoles={[
          {
            id: 1,
            code: "EFI",
            nom: "École fictive I",
            adresse: "https://efi.delibera.space",
            active: true,
          },
          { id: 2, code: "EFM", nom: "École fictive M", adresse: "https://efm.delibera.space" },
        ]}
      />,
    );
    const liens = screen.getAllByRole("link", { name: "Ouvrir" });
    expect(liens.map((l) => l.getAttribute("href"))).toEqual([
      "https://efi.delibera.space/",
      "https://efm.delibera.space/",
    ]);
    expect(screen.getByText("Dernière utilisée")).toBeInTheDocument();
  });

  it("ouvre ici l'école active sans adresse", () => {
    render(<ChoixEcole basePath="" ecoles={[{ id: 1, code: "EFI", nom: "I", active: true }]} />);
    expect(screen.getByRole("link", { name: "Ouvrir ici" })).toHaveAttribute(
      "href",
      expect.stringContaining(ROUTES.deliberations),
    );
  });
});
