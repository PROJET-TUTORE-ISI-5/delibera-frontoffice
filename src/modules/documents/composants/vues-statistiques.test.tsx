import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StatistiquesJury, StatistiquesRattrapage } from "../types";
import { VueJury } from "./vue-jury";
import { VueRattrapage } from "./vue-rattrapage";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const RATTRAPAGE: StatistiquesRattrapage = {
  provisoire: false,
  deliberes: 40,
  etudiantsAuRattrapage: 10,
  uesPresentees: 12,
  uesValidees: 9,
  admisGraceAuRattrapage: 4,
  creditsGagnesMoyenne: 5.7,
  issue: { ADMIS_APRES_RATTRAPAGE: 4, ADMIS: 2, AJOURNE: 4 },
  parNiveau: [
    {
      deliberationId: 1,
      annee: "2025-2026",
      niveau: "ING1",
      provisoire: false,
      etudiantsAuRattrapage: 10,
      creditsAvant: 38.4,
      creditsApres: 44.1,
      seuil: 45,
    },
  ],
  ues: Array.from({ length: 12 }, (_, i) => ({
    code: `UE${i + 1}`,
    libelle: `Unité ${i + 1}`,
    niveau: "ING1",
    credits: 4,
    inscrits: 40,
    presentesAuRattrapage: 1,
    tauxSessionNormale: 50 + i,
    tauxFinal: 80 + i,
  })),
  situationsNonRenseignees: 3,
};

const JURY: StatistiquesJury = {
  provisoire: true,
  deliberes: 40,
  casADeliberer: 6,
  propositionsDefinitives: 36,
  propositionsConfirmees: 33,
  propositionsModifiees: 3,
  modifieesAvecRelevement: 2,
  relevements: 5,
  etudiantsReleves: 4,
  casParNiveau: [
    {
      deliberationId: 1,
      annee: "2025-2026",
      niveau: "ING1",
      provisoire: true,
      repartition: { ADMIS: 3, AJOURNE: 2, A_DELIBERER: 1 },
    },
  ],
  deliberations: [
    {
      deliberationId: 1,
      annee: "2025-2026",
      niveau: "ING1",
      provisoire: true,
      president: "Paule Exemple",
      seuils: [
        { seuil: 45, seuilLimite: 42 },
        { seuil: 50, seuilLimite: 42 },
      ],
      casExamines: 6,
      admisParLeJury: 3,
      dateCloture: null,
    },
    {
      deliberationId: 2,
      annee: "2024-2025",
      niveau: "ING2",
      provisoire: false,
      president: null,
      seuils: [],
      casExamines: 0,
      admisParLeJury: 0,
      dateCloture: "2025-07-17T09:00:00",
    },
  ],
};

describe("VueRattrapage", () => {
  it("affiche les indicateurs, l'issue et les UE les moins validées", () => {
    render(<VueRattrapage stats={RATTRAPAGE} />);
    expect(screen.getByText("25,0 % des délibérés")).toBeInTheDocument();
    expect(screen.getByText("75,0 %")).toBeInTheDocument();
    expect(screen.getByText("9 sur 12 UE présentées")).toBeInTheDocument();
    expect(screen.getByText("+5,7")).toBeInTheDocument();
    expect(screen.getByText(/3 situation\(s\) calculée\(s\) avant/)).toBeInTheDocument();
    const issue = screen.getByRole("list", { name: "Issue du rattrapage" });
    expect(within(issue).getAllByRole("listitem")).toHaveLength(3);
    const avantApres = screen.getByRole("table", {
      name: "Crédits annuels moyens avant et après rattrapage",
    });
    expect(within(avantApres).getByRole("row", { name: "ING1 38,4 44,1" })).toBeInTheDocument();
    expect(screen.getByText(/10 UE sur 12/)).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /UE1 Unité 1 ING1 4 1 50,0 % 80,0 %/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /UE11/ })).not.toBeInTheDocument();
  });
});

describe("VueJury", () => {
  it("affiche les cas à délibérer, la nature des modifications et les seuils", () => {
    render(<VueJury stats={JURY} fuseau="Africa/Douala" />);
    expect(screen.getByText(/Chiffres provisoires/)).toBeInTheDocument();
    expect(screen.getByText("15,0 % des délibérés, statués en séance")).toBeInTheDocument();
    expect(screen.getByText("91,7 % des propositions définitives")).toBeInTheDocument();
    expect(screen.getByText("pour 4 étudiants")).toBeInTheDocument();
    const nature = screen.getByRole("list", { name: "Nature des modifications" });
    expect(within(nature).getByText("66,7 %")).toBeInTheDocument();
    const cas = screen.getByRole("table", { name: "Décisions sur les cas à délibérer" });
    expect(within(cas).getByRole("row", { name: "ING1 3 2 1" })).toBeInTheDocument();
    expect(
      screen.getByRole("row", { name: "ING1 · 2025-2026 Paule Exemple 45 / 50 42 6 3 en cours" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("row", { name: "ING2 · 2024-2025 — — — 0 0 17/07/2025" }),
    ).toBeInTheDocument();
  });
});
