import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { DeliberationVue, MembreJuryVue } from "../types";
import { EcranJurys } from "./ecran-jurys";

const membre = (qualite: MembreJuryVue["qualite"], nomComplet: string): MembreJuryVue => ({
  utilisateurId: 1,
  nomComplet,
  qualite,
  dateDesignation: "2026-11-20",
  compteActif: true,
});

const delib = (id: number, partiel: Partial<DeliberationVue>) =>
  ({
    id,
    anneeCode: "2025-2026",
    niveauCode: `ING${id}`,
    cycleLibelle: "Cycle Ingénieur",
    statut: "EN_PREPARATION",
    jury: [],
    ...partiel,
  }) as DeliberationVue;

const DELIBERATIONS = [
  delib(1, {
    statut: "CLOTUREE",
    jury: [membre("PRESIDENT", "Marie Koné"), membre("MEMBRE", "Jean Tchinda")],
  }),
  delib(2, {
    statut: "PRE_DELIBEREE",
    anneeCode: "2026-2027",
    jury: [membre("PRESIDENT", "Rose Ngo"), membre("MEMBRE", "Félix Ndongo")],
  }),
  delib(3, {}),
];

describe("EcranJurys", () => {
  it("donne l'état et l'action de chaque jury", () => {
    render(<EcranJurys deliberations={DELIBERATIONS} />);
    const ligne = (nom: string) => screen.getByRole("row", { name: new RegExp(nom) });
    expect(within(ligne("ING1")).getByText("Complet · figé")).toBeInTheDocument();
    expect(within(ligne("ING1")).getByRole("link", { name: /Voir le jury/ })).toHaveAttribute(
      "href",
      "/deliberations/1/jury",
    );
    expect(within(ligne("ING2")).getByText("Complet")).toBeInTheDocument();
    expect(within(ligne("ING3")).getByText("À constituer")).toBeInTheDocument();
    expect(
      within(ligne("ING3")).getByRole("link", { name: /Constituer le jury/ }),
    ).toBeInTheDocument();
  });

  it("signale un compte désigné devenu inactif et propose de corriger", () => {
    const inactif = { ...membre("MEMBRE", "Félix Ndongo"), compteActif: false };
    render(
      <EcranJurys
        deliberations={[
          delib(2, { statut: "PRE_DELIBEREE", jury: [membre("PRESIDENT", "Rose Ngo"), inactif] }),
        ]}
      />,
    );
    const ligne = screen.getByRole("row", { name: /ING2/ });
    expect(within(ligne).getByText("1 compte inactif")).toBeInTheDocument();
    expect(within(ligne).getByRole("link", { name: /Corriger le jury/ })).toHaveAttribute(
      "href",
      "/deliberations/2/jury",
    );
  });

  it("filtre par onglet, année et recherche", async () => {
    render(<EcranJurys deliberations={DELIBERATIONS} />);
    await userEvent.click(screen.getByRole("radio", { name: "À compléter (1)" }));
    expect(screen.getAllByRole("row")).toHaveLength(2);
    await userEvent.click(screen.getByRole("radio", { name: "Toutes (3)" }));
    await userEvent.type(screen.getByPlaceholderText("Délibération ou membre"), "ndongo");
    expect(screen.getByRole("row", { name: /ING2/ })).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /ING1/ })).not.toBeInTheDocument();
  });
});
