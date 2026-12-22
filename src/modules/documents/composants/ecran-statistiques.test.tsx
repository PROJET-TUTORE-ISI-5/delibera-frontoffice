import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LigneStatistiques, Statistiques } from "../types";
import { EcranStatistiques } from "./ecran-statistiques";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/statistiques",
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

beforeEach(() => replace.mockClear());

function ligne(partiel: Partial<LigneStatistiques>): LigneStatistiques {
  return {
    deliberationId: 3,
    annee: "2025-2026",
    niveau: "ING1",
    filiere: null,
    provisoire: false,
    effectif: 0,
    deliberes: 0,
    admis: 0,
    tauxAdmission: null,
    repartition: {},
    decisionsJury: 0,
    ...partiel,
  };
}

const ING1 = ligne({
  effectif: 40,
  deliberes: 40,
  admis: 30,
  tauxAdmission: 75,
  repartition: {
    ADMIS: 27,
    ADMIS_APRES_RATTRAPAGE: 3,
    SOUS_CONDITION: 2,
    AJOURNE: 6,
    BLOQUE_POUR_DETTE: 2,
  },
});
const ING1_SUIVANTE = ligne({
  deliberationId: 1,
  annee: "2026-2027",
  provisoire: true,
  effectif: 10,
  deliberes: 8,
  admis: 4,
  tauxAdmission: 50,
  repartition: { ADMIS: 4, AJOURNE: 4, A_DELIBERER: 2 },
});

const STATS: Statistiques = {
  provisoire: false,
  synthese: { ...ING1, deliberationId: null, annee: null, niveau: null },
  parNiveau: [ING1],
  parFiliere: [{ ...ING1, filiere: "TC" }],
};

const OPTIONS = {
  annees: [
    { id: 1, code: "2025-2026" },
    { id: 2, code: "2026-2027" },
  ],
  niveaux: [{ id: 11, code: "ING1", libelle: "Ingénieur 1" }],
  filieres: [{ id: 41, code: "TC", libelle: "Tronc commun" }],
  fuseau: "Africa/Douala",
};

describe("EcranStatistiques", () => {
  it("affiche les indicateurs, la répartition et la synthèse par filière", () => {
    render(
      <EcranStatistiques donnees={{ vue: "ensemble", stats: STATS }} filtres={{}} {...OPTIONS} />,
    );
    // Indicateur et ligne de la filière.
    expect(screen.getAllByText("75,0 %")).toHaveLength(2);
    expect(screen.getByText("30 admis dont 3 après rattrapage")).toBeInTheDocument();
    expect(screen.getByText("6 ajournés · 2 bloqués pour dette")).toBeInTheDocument();
    const repartition = screen.getByRole("list", { name: "Répartition des décisions" });
    expect(within(repartition).getAllByRole("listitem")).toHaveLength(5);
    expect(within(repartition).getByText("67,5 %")).toBeInTheDocument();
    const tableau = screen.getByRole("table", { name: "" });
    expect(within(tableau).getByRole("row", { name: /TC ING1 40/ })).toBeInTheDocument();
    expect(screen.getByText(/ne couvre qu’une année \(2025-2026\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Chiffres provisoires/)).not.toBeInTheDocument();
  });

  it("exporte avec les filtres et les change dans l'URL", async () => {
    render(
      <EcranStatistiques
        donnees={{ vue: "ensemble", stats: STATS }}
        filtres={{ anneeId: 1 }}
        {...OPTIONS}
      />,
    );
    expect(screen.getByRole("link", { name: "Exporter (XLSX)" })).toHaveAttribute(
      "href",
      "/app/api/v1/statistiques/export?anneeId=1",
    );
    await userEvent.click(screen.getByRole("button", { name: /Filière/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /TC/ }));
    expect(replace).toHaveBeenCalledWith("/statistiques?anneeId=1&filiereId=41", {
      scroll: false,
    });
  });

  it("signale les chiffres provisoires et les dossiers à délibérer, sur plusieurs années", () => {
    const deux: Statistiques = {
      provisoire: true,
      synthese: {
        ...ING1,
        deliberationId: null,
        provisoire: true,
        effectif: 50,
        deliberes: 48,
        admis: 34,
        tauxAdmission: 70.8,
        repartition: {
          ADMIS: 31,
          ADMIS_APRES_RATTRAPAGE: 3,
          SOUS_CONDITION: 2,
          AJOURNE: 10,
          BLOQUE_POUR_DETTE: 2,
          A_DELIBERER: 2,
        },
      },
      parNiveau: [ING1, ING1_SUIVANTE],
      parFiliere: [],
    };
    render(
      <EcranStatistiques donnees={{ vue: "ensemble", stats: deux }} filtres={{}} {...OPTIONS} />,
    );
    expect(screen.getByText(/Chiffres provisoires/)).toBeInTheDocument();
    expect(screen.getByText(/2 années · 2 à délibérer/)).toBeInTheDocument();
    const evolution = screen.getByRole("table", { name: "Taux d’admission par année" });
    expect(within(evolution).getByRole("row", { name: "2026-2027 50,0 %" })).toBeInTheDocument();
  });

  it("garde les filtres d'un onglet à l'autre et dans l'onglet ouvert", async () => {
    render(
      <EcranStatistiques
        donnees={{ vue: "jury", stats: null }}
        filtres={{ anneeId: 1 }}
        {...OPTIONS}
      />,
    );
    expect(screen.getByRole("tab", { name: "UE et rattrapage" })).toHaveAttribute(
      "href",
      "/statistiques?anneeId=1&vue=rattrapage",
    );
    expect(screen.getByRole("tab", { name: "Vue d’ensemble" })).toHaveAttribute(
      "href",
      "/statistiques?anneeId=1",
    );
    expect(screen.getByRole("tab", { name: "Décisions du jury" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: /Filière/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /TC/ }));
    expect(replace).toHaveBeenCalledWith("/statistiques?anneeId=1&filiereId=41&vue=jury", {
      scroll: false,
    });
  });

  it("explique un refus et une sélection vide", () => {
    const { rerender } = render(
      <EcranStatistiques donnees={{ vue: "ensemble", stats: null }} filtres={{}} {...OPTIONS} />,
    );
    expect(screen.getByText(/ne vous est ouverte en statistiques/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Exporter (XLSX)" })).not.toBeInTheDocument();
    const vide: Statistiques = {
      provisoire: false,
      synthese: ligne({ deliberationId: null }),
      parNiveau: [],
      parFiliere: [],
    };
    rerender(
      <EcranStatistiques
        donnees={{ vue: "ensemble", stats: vide }}
        filtres={{ filiereId: 41 }}
        {...OPTIONS}
      />,
    );
    expect(screen.getByText("Aucun résultat dans cette sélection")).toBeInTheDocument();
  });
});
