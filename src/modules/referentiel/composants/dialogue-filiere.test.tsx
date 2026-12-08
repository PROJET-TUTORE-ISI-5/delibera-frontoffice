import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Cycle, FiliereVue, Niveau } from "../types";
import { DialogueFiliere } from "./dialogue-filiere";

// Radix mesure ses contrôles : jsdom n'a ni ResizeObserver ni scrollIntoView.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const enregistrerFiliere = vi.fn();
vi.mock("../actions", () => ({
  enregistrerFiliere: (...args: unknown[]) => enregistrerFiliere(...args),
}));

const CYCLES: Cycle[] = [
  { id: 7, code: "ING", libelle: "Cycle Ingénieur" },
  { id: 1, code: "LIC", libelle: "Licence" },
];

function niveau(id: number, libelle: string, numero: number, cycle: Cycle): Niveau {
  return {
    id,
    code: libelle.replace(" ", "").toUpperCase(),
    numero,
    libelle,
    diplomant: false,
    cycleId: cycle.id,
    cycleCode: cycle.code,
    cycleLibelle: cycle.libelle,
    niveauSuivantId: null,
    niveauSuivantCode: null,
  };
}

const NIVEAUX: Niveau[] = [
  niveau(11, "Ing 1", 1, CYCLES[0]!),
  niveau(12, "Ing 2", 2, CYCLES[0]!),
  niveau(13, "Ing 3", 3, CYCLES[0]!),
  niveau(21, "L1", 1, CYCLES[1]!),
];

function afficher(filiere?: FiliereVue, onEnregistre = vi.fn()) {
  render(
    <DialogueFiliere
      filiere={filiere}
      cycleId={7}
      cycles={CYCLES}
      niveaux={NIVEAUX}
      onFermer={() => {}}
      onEnregistre={onEnregistre}
    />,
  );
  return onEnregistre;
}

describe("DialogueFiliere", () => {
  it("ne propose comme niveaux couverts que les niveaux du cycle de la filière", () => {
    // Étant donné une nouvelle filière du cycle Ingénieur
    afficher();
    // Alors Ing 1 à Ing 3 sont proposés, pas le L1 de la Licence
    const groupe = screen.getByRole("group", { name: /Niveaux couverts/ });
    expect(groupe).toHaveTextContent("Ing 1");
    expect(groupe).toHaveTextContent("Ing 3");
    expect(groupe).not.toHaveTextContent("L1");
  });

  it("envoie les niveaux cochés et rouvre le cycle de la filière", async () => {
    enregistrerFiliere.mockResolvedValue({ ok: true, id: 42 });
    const onEnregistre = afficher();
    // Quand on saisit la filière et coche Ing 3
    await userEvent.type(screen.getByRole("textbox", { name: /Code/ }), "ISI");
    await userEvent.type(screen.getByRole("textbox", { name: /Libellé/ }), "Informatique");
    await userEvent.click(screen.getByRole("checkbox", { name: /Ing 3/ }));
    await userEvent.click(screen.getByRole("button", { name: "Créer la filière" }));
    // Alors la Server Function reçoit le niveau coché
    expect(enregistrerFiliere).toHaveBeenCalledWith(null, {
      code: "ISI",
      libelle: "Informatique",
      cycleId: "7",
      niveauIds: ["13"],
    });
    expect(onEnregistre).toHaveBeenCalledWith(7);
  });

  it("exige au moins un niveau couvert", async () => {
    enregistrerFiliere.mockClear();
    afficher();
    await userEvent.type(screen.getByRole("textbox", { name: /Code/ }), "ISI");
    await userEvent.type(screen.getByRole("textbox", { name: /Libellé/ }), "Informatique");
    await userEvent.click(screen.getByRole("button", { name: "Créer la filière" }));
    expect(await screen.findByText("Choisissez au moins un niveau couvert.")).toBeInTheDocument();
    expect(enregistrerFiliere).not.toHaveBeenCalled();
  });

  it("fige le cycle d'une filière existante", () => {
    afficher({
      id: 42,
      code: "ISI",
      libelle: "Informatique",
      cycle: CYCLES[0]!,
      niveaux: [{ id: 13, code: "ING3", libelle: "Ing 3" }],
    });
    expect(screen.getByRole("combobox", { name: /Cycle/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Ing 3/ })).toBeChecked();
  });
});
