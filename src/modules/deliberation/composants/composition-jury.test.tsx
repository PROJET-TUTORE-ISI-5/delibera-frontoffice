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

const COMPTES: CompteDesignable[] = [
  { id: 1, prenom: "Marie", nom: "Koné", email: "m.kone@exemple.test", actif: true },
  { id: 4, prenom: "Aline", nom: "Ewane", email: "a.ewane@exemple.test", actif: true },
  { id: 5, prenom: "Hervé", nom: "Talla", email: "h.talla@exemple.test", actif: false },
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
    expect(screen.getByRole("option", { name: /Hervé Talla/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(screen.getByRole("option", { name: /Aline Ewane/ }));
    await user.click(screen.getByRole("button", { name: "Ajouter" }));
    await user.click(screen.getByRole("button", { name: /Enregistrer et notifier/ }));
    expect(constituerJury).toHaveBeenCalledWith(2, 1, [4]);
    expect(push).toHaveBeenCalledWith("/deliberations/2");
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
