import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FiliereVue, Niveau } from "@/modules/referentiel/types";

import type { ReglePassageVue } from "../types";
import { EditeurRegle } from "./editeur-regle";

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
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));
const enregistrerRegle = vi.fn();
vi.mock("../actions", () => ({
  enregistrerRegle: (...args: unknown[]) => enregistrerRegle(...args),
}));

const ING = { id: 7, code: "ING", libelle: "Cycle Ingénieur" };
const ING1 = { id: 11, code: "ING1", libelle: "Ing 1" };
const ING2 = { id: 12, code: "ING2", libelle: "Ing 2" };
const NIVEAUX: Niveau[] = [
  { ...ING1, numero: 1, niveauSuivantId: 12, niveauSuivantCode: "ING2" },
  { ...ING2, numero: 2, niveauSuivantId: null, niveauSuivantCode: null },
].map((n) => ({
  ...n,
  diplomant: false,
  cycleId: ING.id,
  cycleCode: ING.code,
  cycleLibelle: ING.libelle,
}));
const FILIERES: FiliereVue[] = [
  { id: 41, code: "TC", libelle: "Tronc commun", cycle: ING, niveaux: [ING1, ING2] },
];

const ACTIVE: ReglePassageVue = {
  id: 1,
  code: "ING-N1-N2",
  libelle: "Passage d’Ing 1 en Ing 2",
  version: 1,
  statut: "ACTIVE",
  modifiable: false,
  dateEffet: "2026-09-01",
  dateActivation: "2026-09-01T08:00:00Z",
  combinaison: "ET",
  niveau: ING1,
  niveauArrivee: ING2,
  filiere: null,
  specialite: null,
  conditions: [
    {
      id: 1,
      ordre: 1,
      variable: "CREDITS_ANNUELS",
      operateur: "SUP_EGAL",
      valeur: 45,
      derogeable: true,
      seuilLimite: 42,
      niveau: null,
      ue: null,
    },
  ],
  deliberations: 2,
};

function afficher(regle?: ReglePassageVue, peutGerer = true) {
  render(
    <EditeurRegle
      regle={regle}
      regles={regle ? [regle] : []}
      niveaux={NIVEAUX}
      filieres={FILIERES}
      specialites={[]}
      ues={[]}
      peutGerer={peutGerer}
    />,
  );
}

describe("EditeurRegle", () => {
  it("ne préremplit aucun nombre pour une nouvelle règle (BNF02)", () => {
    afficher();
    expect(screen.getByRole("textbox", { name: "Valeur de la condition 1" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Seuil limite de la condition 1" })).toHaveValue("");
    expect(screen.getByRole("button", { name: /Activer la règle/ })).toBeInTheDocument();
  });

  it("n'ouvre le seuil limite qu'à une condition dérogeable", async () => {
    afficher(ACTIVE);
    const seuil = screen.getByRole("textbox", { name: "Seuil limite de la condition 1" });
    expect(seuil).toBeEnabled();
    await userEvent.click(screen.getByRole("switch", { name: "Condition 1 dérogeable" }));
    expect(seuil).toBeDisabled();
    expect(seuil).toHaveValue("");
  });

  it("reflète la saisie dans la lecture en clair", async () => {
    afficher(ACTIVE);
    expect(screen.getByText("De Ing 1 vers Ing 2 (toutes filières)")).toBeInTheDocument();
    expect(screen.getByText(/Crédits annuels ≥ 45 \(dérogeable jusqu’à 42\)/)).toBeInTheDocument();
    const valeur = screen.getByRole("textbox", { name: "Valeur de la condition 1" });
    await userEvent.clear(valeur);
    await userEvent.type(valeur, "48");
    expect(screen.getByText(/Crédits annuels ≥ 48/)).toBeInTheDocument();
  });

  it("annonce qu'enregistrer une règle active crée la version 2", async () => {
    enregistrerRegle.mockResolvedValue({ ok: true, id: 9 });
    afficher(ACTIVE);
    expect(screen.getByText(/Enregistrer crée la version 2 de ING-N1-N2/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(enregistrerRegle).toHaveBeenCalledWith(
      { type: "nouvelle-version", id: 1 },
      expect.objectContaining({ code: "ING-N1-N2" }),
      false,
    );
  });

  it("confirme avant d'activer une version qui archive la règle active", async () => {
    afficher(ACTIVE);
    await userEvent.click(screen.getByRole("button", { name: /Activer la version 2/ }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/sera archivée/);
    expect(enregistrerRegle).not.toHaveBeenCalled();
  });

  it("montre la règle en lecture seule sans REGLE_GERER", () => {
    afficher(ACTIVE, false);
    expect(screen.getByRole("textbox", { name: "Valeur de la condition 1" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).not.toBeInTheDocument();
  });
});
