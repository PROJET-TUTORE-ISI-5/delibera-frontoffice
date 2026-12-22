import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CompteDesignable, DeliberationVue } from "../types";
import { CompositionJury } from "./composition-jury";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn() } }));
const constituerJury = vi.fn();
vi.mock("../actions-cloture", () => ({
  constituerJury: (...a: unknown[]) => constituerJury(...a),
}));

/** Comptes actifs seulement, comme GET /deliberations/{id}/comptes-designables. */
const COMPTES: CompteDesignable[] = [
  { id: 4, nomComplet: "Aline Ewane", email: "a.ewane@exemple.test" },
  { id: 1, nomComplet: "Marie Koné", email: "m.kone@exemple.test" },
];

const D: DeliberationVue = {
  id: 2,
  anneeId: 2,
  anneeCode: "2026-2027",
  anneeStatut: "OUVERTE",
  niveauId: 12,
  niveauCode: "ING2",
  cycleId: 1,
  cycleLibelle: "Cycle Ingénieur",
  statut: "EN_PREPARATION",
  parametres: null,
  regles: [],
  jury: [
    {
      utilisateurId: 1,
      nomComplet: "Marie Koné",
      qualite: "PRESIDENT",
      dateDesignation: "2026-11-20",
      compteActif: true,
    },
  ],
  datePreDeliberation: null,
  dateSeance: null,
  dateCloture: null,
  datePublication: null,
  verrou: 0,
};

beforeEach(() => {
  constituerJury.mockReset();
  push.mockReset();
});

describe("composition du jury", () => {
  it("signale l'absence de membre et n'envoie rien", async () => {
    const user = userEvent.setup();
    render(<CompositionJury deliberation={D} comptes={COMPTES} fuseau="Africa/Douala" />);
    expect(screen.getByText("Au moins un membre").closest("li")).toHaveTextContent("à corriger");
    await user.click(screen.getByRole("button", { name: /Enregistrer et notifier/ }));
    expect(screen.getByText(/ne respecte pas les contrôles/)).toBeInTheDocument();
    expect(constituerJury).not.toHaveBeenCalled();
  });

  it("ajoute un membre actif puis enregistre", async () => {
    const user = userEvent.setup();
    constituerJury.mockResolvedValue({ ok: true, valeur: D });
    render(<CompositionJury deliberation={D} comptes={COMPTES} fuseau="Africa/Douala" />);
    await user.click(screen.getByRole("combobox", { name: "" }));
    await user.click(screen.getByRole("option", { name: /Aline Ewane/ }));
    await user.click(screen.getByRole("button", { name: "Ajouter" }));
    await user.click(screen.getByRole("button", { name: /Enregistrer et notifier/ }));
    expect(constituerJury).toHaveBeenCalledWith(2, 1, [4]);
    expect(push).toHaveBeenCalledWith("/deliberations/2");
  });

  it("signale un membre au compte inactif et demande de le remplacer", async () => {
    const user = userEvent.setup();
    const jury = [
      ...D.jury,
      {
        utilisateurId: 5,
        nomComplet: "Hervé Talla",
        qualite: "MEMBRE" as const,
        dateDesignation: "2026-11-20",
        compteActif: false,
      },
    ];
    render(
      <CompositionJury deliberation={{ ...D, jury }} comptes={COMPTES} fuseau="Africa/Douala" />,
    );
    expect(screen.getByText(/compte inactif : à remplacer/)).toBeInTheDocument();
    expect(screen.getByText("Inactif")).toBeInTheDocument();
    expect(
      screen.getByText("Tous les comptes désignés sont actifs").closest("li"),
    ).toHaveTextContent("à corriger");
    await user.click(screen.getByRole("button", { name: /Enregistrer et notifier/ }));
    expect(constituerJury).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Retirer Hervé Talla" }));
    expect(
      screen.getByText("Tous les comptes désignés sont actifs").closest("li"),
    ).toHaveTextContent("respecté");
  });

  it("demande un autre président si le sien est inactif", () => {
    const jury = [{ ...D.jury[0]!, compteActif: false }];
    render(
      <CompositionJury
        deliberation={{ ...D, jury }}
        comptes={COMPTES.filter((c) => c.id !== 1)}
        fuseau="Africa/Douala"
      />,
    );
    expect(
      screen.getByText(/Marie Koné est inactif : choisissez un autre président/),
    ).toBeInTheDocument();
  });

  it("est en lecture seule une fois la délibération clôturée", () => {
    render(
      <CompositionJury
        deliberation={{ ...D, statut: "CLOTUREE" }}
        comptes={COMPTES}
        fuseau="Africa/Douala"
      />,
    );
    expect(screen.getByText(/composition du jury est figée/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).not.toBeInTheDocument();
  });
});
