import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AnneeVue, MaquetteVue, Niveau, SemestreVue, StatutAnnee } from "../types";
import { OngletMaquettes } from "./onglet-maquettes";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

vi.mock("../actions", () => ({ supprimerMaquette: vi.fn() }));

const ING1 = { id: 11, code: "ING1", libelle: "Ing 1" };
const NIVEAUX: Niveau[] = [
  {
    ...ING1,
    numero: 1,
    diplomant: false,
    cycleId: 7,
    cycleCode: "ING",
    cycleLibelle: "Cycle Ingénieur",
    niveauSuivantId: null,
    niveauSuivantCode: null,
  },
];
const SEMESTRES: SemestreVue[] = [
  { id: 201, anneeId: 2, libelle: "Semestre 1", rang: 1 },
  { id: 202, anneeId: 2, libelle: "Semestre 2", rang: 2 },
];

/** Les crédits de l'UE (7) diffèrent volontairement de la somme des enseignements (3 + 3). */
const MAQUETTE: MaquetteVue = {
  id: 91,
  ue: { id: 71, code: "MATH101", libelle: "Mathématiques 1" },
  niveau: ING1,
  semestre: { ...SEMESTRES[0]!, anneeCode: "2026-2027" },
  obligatoire: true,
  credits: 7,
  filieres: [{ id: 41, code: "TC", libelle: "Tronc commun" }],
  specialites: [],
  enseignements: [
    {
      id: 1,
      ec: { id: 81, code: "ALG", libelle: "Algèbre" },
      credits: 3,
      typesEvaluation: [{ id: 1, nature: "SN", libelle: "Examen", pourcentage: 100 }],
    },
    {
      id: 2,
      ec: { id: 82, code: "ANA", libelle: "Analyse" },
      credits: 3,
      typesEvaluation: [{ id: 2, nature: "SN", libelle: "Examen", pourcentage: 100 }],
    },
  ],
};

function afficher(statut: StatutAnnee) {
  const annee: AnneeVue = {
    id: 2,
    code: "2026-2027",
    dateDebut: "2026-09-01",
    dateFin: "2027-07-31",
    statut,
  };
  render(
    <OngletMaquettes
      annees={[annee]}
      anneeChoisie={annee}
      semestres={SEMESTRES}
      maquettes={[MAQUETTE]}
      niveaux={NIVEAUX}
      niveauId={ING1.id}
      onChoisirAnnee={() => {}}
      onChoisirNiveau={() => {}}
      onNouvelleMaquette={() => {}}
      onModifierMaquette={() => {}}
    />,
  );
}

describe("OngletMaquettes", () => {
  it("affiche les crédits de l'UE renvoyés par l'API, sans les recalculer", () => {
    afficher("OUVERTE");
    expect(screen.getByText("7 crédits")).toBeInTheDocument();
    expect(screen.queryByText("6 crédits")).not.toBeInTheDocument();
  });

  it("présente chaque semestre de l'année, même vide", () => {
    afficher("OUVERTE");
    expect(screen.getByText("Semestre 1")).toBeInTheDocument();
    expect(screen.getByText("Semestre 2")).toBeInTheDocument();
    expect(screen.getByText("Aucune UE programmée")).toBeInTheDocument();
  });

  it("propose de programmer, modifier et retirer une UE tant que l'année est ouverte", () => {
    afficher("OUVERTE");
    expect(screen.getByRole("button", { name: /Programmer une UE/ })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Modifier l.UE programmée MATH101/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retirer l.UE MATH101/ })).toBeInTheDocument();
  });

  it("n'offre plus d'ajout ni de modification pour une année clôturée", () => {
    afficher("CLOTUREE");
    expect(screen.queryByRole("button", { name: /Programmer une UE/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Modifier/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retirer/ })).not.toBeInTheDocument();
    expect(screen.getByText(/maquette ne change plus/)).toBeInTheDocument();
  });
});
