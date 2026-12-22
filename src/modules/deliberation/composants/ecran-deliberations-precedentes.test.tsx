import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { LignePrecedente } from "../precedentes";
import type { DeliberationVue } from "../types";
import { EcranDeliberationsPrecedentes } from "./ecran-deliberations-precedentes";

const ligne = (
  id: number,
  anneeCode: string,
  chiffres: LignePrecedente["chiffres"],
  partiel: Partial<DeliberationVue> = {},
): LignePrecedente => ({
  deliberation: {
    id,
    anneeCode,
    niveauCode: `ING${id}`,
    cycleLibelle: "Cycle Ingénieur",
    statut: "CLOTUREE",
    dateCloture: "2026-07-15T12:30:00",
    datePublication: null,
    jury: [],
    ...partiel,
  } as DeliberationVue,
  president: id === 1 ? "Marie Koné" : null,
  chiffres,
});

const LIGNES = [
  ligne(
    1,
    "2025-2026",
    { deliberes: 48, admis: 32, tauxAdmission: 66.7 },
    { datePublication: "2026-07-16" },
  ),
  ligne(2, "2024-2025", null),
];

describe("EcranDeliberationsPrecedentes", () => {
  it("groupe par année et ouvre le tableau de bord", () => {
    render(<EcranDeliberationsPrecedentes lignes={LIGNES} fuseau="Africa/Douala" />);
    const premiere = screen.getByRole("row", { name: /ING1 · Cycle Ingénieur/ });
    expect(within(premiere).getByText("32 · 66,7 %")).toBeInTheDocument();
    expect(within(premiere).getByText("Marie Koné")).toBeInTheDocument();
    expect(within(premiere).getByText(/Publiée le 16\/07\/2026/)).toBeInTheDocument();
    expect(
      within(premiere).getByRole("link", { name: "Consulter ING1 · 2025-2026" }),
    ).toHaveAttribute("href", "/deliberations/1");
    expect(screen.getByText(/48 étudiants délibérés/)).toBeInTheDocument();
    const seconde = screen.getByRole("row", { name: /ING2 · Cycle Ingénieur/ });
    expect(within(seconde).getAllByText("—").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/avec l’accès aux statistiques/)).toBeInTheDocument();
  });

  it("replie une année et filtre par recherche", async () => {
    render(<EcranDeliberationsPrecedentes lignes={LIGNES} fuseau="Africa/Douala" />);
    await userEvent.click(screen.getByRole("button", { name: /2024-2025/ }));
    expect(screen.queryByRole("row", { name: /ING2 · Cycle/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Niveau ou président"), "kone");
    expect(screen.queryByRole("button", { name: /2024-2025/ })).not.toBeInTheDocument();
    expect(screen.getByText(/1 délibération clôturée sur 2/)).toBeInTheDocument();
  });

  it("explique l'absence de délibération clôturée", () => {
    render(<EcranDeliberationsPrecedentes lignes={[]} fuseau="Africa/Douala" />);
    expect(screen.getByText("Aucune délibération clôturée")).toBeInTheDocument();
  });
});
