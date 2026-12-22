import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EntreeSelecteur } from "@/modules/deliberation/navigation";

import { SelecteurDeliberation } from "./selecteur-deliberation";

const push = vi.fn();
let chemin = "/deliberations/3/proces-verbaux";
vi.mock("next/navigation", () => ({
  usePathname: () => chemin,
  useRouter: () => ({ push }),
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = vi.fn();

const ENTREES: EntreeSelecteur[] = [
  {
    id: 1,
    niveauCode: "ING1",
    cycleLibelle: "Cycle Ingénieur",
    anneeCode: "2026-2027",
    statut: "PRE_DELIBEREE",
    membre: false,
    president: false,
  },
  {
    id: 3,
    niveauCode: "ING1",
    cycleLibelle: "Cycle Ingénieur",
    anneeCode: "2025-2026",
    statut: "CLOTUREE",
    membre: true,
    president: true,
  },
];
const DROITS = { documents: true, reclamations: false, jury: false, rattrapage: false };

beforeEach(() => {
  push.mockClear();
  chemin = "/deliberations/3/proces-verbaux";
});

describe("SelecteurDeliberation", () => {
  it("affiche la délibération de la page et ses liens", () => {
    render(<SelecteurDeliberation entrees={ENTREES} droits={DROITS} />);
    expect(screen.getByRole("combobox", { name: "Choisir une délibération" })).toHaveTextContent(
      "ING1 · 2025-2026",
    );
    expect(screen.getByRole("link", { name: "Suivi de la délibération" })).toHaveAttribute(
      "href",
      "/deliberations/3",
    );
    // Président : réclamations, même sans RECLAMATION_TRAITER.
    expect(screen.getByRole("link", { name: "Réclamations" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Procès-verbaux" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("link", { name: "Jury" })).not.toBeInTheDocument();
  });

  it("change de délibération en gardant la page", async () => {
    render(<SelecteurDeliberation entrees={ENTREES} droits={DROITS} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Choisir une délibération" }));
    expect(await screen.findByText("Clôturée · vous présidez le jury")).toBeInTheDocument();
    expect(screen.getByText("2026-2027")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: /Pré-délibérée/ }));
    expect(push).toHaveBeenCalledWith("/deliberations/1/proces-verbaux");
  });

  it("invite à choisir hors d'une délibération, sans liens", () => {
    chemin = "/statistiques";
    render(<SelecteurDeliberation entrees={ENTREES} droits={DROITS} />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Choisir une délibération");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("se désactive sans délibération", () => {
    chemin = "/";
    render(<SelecteurDeliberation entrees={[]} droits={DROITS} />);
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(screen.getByRole("combobox")).toHaveTextContent("Aucune délibération");
  });
});
