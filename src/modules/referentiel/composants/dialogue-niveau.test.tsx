import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Cycle, Niveau } from "../types";
import { DialogueNiveau } from "./dialogue-niveau";

// Radix et cmdk mesurent leurs contrôles : jsdom n'a ni ResizeObserver ni scrollIntoView.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const enregistrerNiveau = vi.fn();
vi.mock("../actions", () => ({
  enregistrerNiveau: (...args: unknown[]) => enregistrerNiveau(...args),
}));

const CYCLES: Cycle[] = [
  { id: 1, code: "LIC", libelle: "Licence" },
  { id: 2, code: "MAS", libelle: "Master" },
];

const NIVEAUX: Niveau[] = [
  {
    id: 3,
    code: "L3",
    numero: 3,
    libelle: "L3",
    diplomant: true,
    cycleId: 1,
    cycleCode: "LIC",
    cycleLibelle: "Licence",
    niveauSuivantId: null,
    niveauSuivantCode: null,
  },
  {
    id: 4,
    code: "M1",
    numero: 1,
    libelle: "M1",
    diplomant: false,
    cycleId: 2,
    cycleCode: "MAS",
    cycleLibelle: "Master",
    niveauSuivantId: null,
    niveauSuivantCode: null,
  },
];

function afficher(niveau?: Niveau) {
  render(
    <DialogueNiveau
      niveau={niveau}
      cycleId={1}
      cycles={CYCLES}
      niveaux={NIVEAUX}
      onFermer={() => {}}
      onEnregistre={() => {}}
    />,
  );
}

describe("DialogueNiveau", () => {
  it("propose comme niveau suivant les niveaux des autres cycles, sans le niveau lui-même", async () => {
    // Étant donné la modification du L3 (Licence)
    afficher(NIVEAUX[0]);
    // Quand on ouvre le choix du niveau suivant
    await userEvent.click(screen.getByRole("combobox", { name: /Niveau suivant/ }));
    // Alors le M1 du Master est proposé, mais pas le L3
    const liste = await screen.findByRole("listbox");
    expect(within(liste).getByText("M1 (M1)")).toBeInTheDocument();
    expect(within(liste).queryByText("L3 (L3)")).not.toBeInTheDocument();
  });

  it("ne coche pas « diplômant » d'office pour un nouveau niveau sans suivant", () => {
    afficher();
    expect(screen.getByRole("switch", { name: /Niveau diplômant/ })).not.toBeChecked();
  });

  it("n'envoie rien tant que le code, le numéro et le libellé manquent", async () => {
    afficher();
    await userEvent.click(screen.getByRole("button", { name: "Créer le niveau" }));
    expect(await screen.findByText("Saisissez le code.")).toBeInTheDocument();
    expect(screen.getByText("Saisissez un numéro entier.")).toBeInTheDocument();
    expect(enregistrerNiveau).not.toHaveBeenCalled();
  });

  it("affiche sous le niveau suivant le refus de l'API (boucle)", async () => {
    enregistrerNiveau.mockResolvedValue({
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: { niveauSuivantId: "La chaîne des niveaux suivants bouclerait." },
    });
    afficher(NIVEAUX[0]);
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText("La chaîne des niveaux suivants bouclerait."),
    ).toBeInTheDocument();
  });
});
