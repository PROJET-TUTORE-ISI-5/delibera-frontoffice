import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DeliberationVue, EtatDecision, SituationVue } from "../types";
import { TableauDeBord } from "./tableau-de-bord";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn() } }));
const ouvrirSeance = vi.fn();
vi.mock("../actions", () => ({
  lancerPreDeliberation: vi.fn(),
  ouvrirSeance: (...args: unknown[]) => ouvrirSeance(...args),
}));

const DELIBERATION: DeliberationVue = {
  id: 1,
  anneeId: 2,
  anneeCode: "2026-2027",
  anneeStatut: "OUVERTE",
  niveauId: 11,
  niveauCode: "ING1",
  cycleId: 1,
  cycleLibelle: "Cycle Ingénieur",
  statut: "PRE_DELIBEREE",
  parametres: { id: 5, version: 2 },
  regles: [{ id: 21, code: "ING-N1-N2", version: 1, filiere: null, specialite: null }],
  jury: [
    {
      utilisateurId: 3,
      nomComplet: "Président Fictif",
      qualite: "PRESIDENT",
      dateDesignation: "2026-11-20",
      compteActif: true,
    },
    {
      utilisateurId: 4,
      nomComplet: "Membre Fictif",
      qualite: "MEMBRE",
      dateDesignation: "2026-11-20",
      compteActif: true,
    },
  ],
  datePreDeliberation: "2026-12-18T17:05:00",
  dateSeance: null,
  dateCloture: null,
  datePublication: null,
  verrou: 0,
};

function situation(i: number, credits: number, etat: EtatDecision): SituationVue {
  return {
    id: i,
    propositionId: 100 + i,
    inscriptionAnnuelleId: 200 + i,
    matricule: `ETU-000${i}`,
    nom: "FICTIF",
    prenom: `Étudiant${i}`,
    filiere: "TC",
    version: 1,
    creditsAnnuels: credits,
    creditsCumules: credits,
    creditsReputes: 0,
    detteTotale: 0,
    moyenne: 11.5,
    incomplete: false,
    etatPropose: etat,
    explication: null,
    regle: "ING-N1-N2",
    regleVersion: 1,
    etatDecide: null,
    etatRetenu: etat,
    verrou: 0,
  };
}

const SITUATIONS = [
  situation(1, 60, "ADMIS"),
  situation(2, 42, "A_DELIBERER"),
  situation(3, 44, "A_DELIBERER"),
  situation(4, 30, "AJOURNE"),
];

function afficher(props: Partial<Parameters<typeof TableauDeBord>[0]> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <TableauDeBord
        deliberation={DELIBERATION}
        situations={SITUATIONS}
        peutLancer
        peutOuvrirSeance
        fictif
        fuseau="Africa/Douala"
        {...props}
      />
    </QueryClientProvider>,
  );
}

describe("tableau de bord de la délibération", () => {
  it("filtre le tableau en cliquant sur un indicateur", async () => {
    const user = userEvent.setup();
    afficher();
    expect(screen.getByText("ETU-0001")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /À délibérer/ }));

    expect(screen.queryByText("ETU-0001")).not.toBeInTheDocument();
    expect(screen.getByText("ETU-0002")).toBeInTheDocument();
    expect(screen.getByText("ETU-0003")).toBeInTheDocument();
  });

  it("montre les cas critiques et les dossiers non statués", async () => {
    const user = userEvent.setup();
    const decide = { ...situation(5, 43, "A_DELIBERER"), etatDecide: "SOUS_CONDITION" as const };
    afficher({ situations: [...SITUATIONS, { ...decide, etatRetenu: "SOUS_CONDITION" }] });
    expect(screen.getAllByText("Cas critique")).toHaveLength(3);
    expect(screen.getAllByText("Non statué")).toHaveLength(4);

    await user.click(screen.getByRole("radio", { name: "Cas critiques (3)" }));
    expect(screen.getByText("3 cas critiques")).toBeInTheDocument();
    expect(screen.getByText(/Dossiers entre le seuil limite et le seuil/)).toBeInTheDocument();
    expect(screen.queryByText("ETU-0001")).not.toBeInTheDocument();
    expect(screen.getByText("ETU-0005")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Non statués (4)" }));
    expect(screen.getByText("ETU-0001")).toBeInTheDocument();
    expect(screen.queryByText("ETU-0005")).not.toBeInTheDocument();
  });

  it("donne les seuils figés dans le bandeau des cas critiques (décision 0033)", async () => {
    const user = userEvent.setup();
    const condition = {
      id: 1,
      ordre: 1,
      variable: "CREDITS_ANNUELS" as const,
      operateur: "SUP_EGAL" as const,
      valeur: 45,
      derogeable: true,
      seuilLimite: 42,
      niveau: null,
      ue: null,
    };
    afficher({
      deliberation: {
        ...DELIBERATION,
        regles: [{ ...DELIBERATION.regles[0]!, conditions: [condition] }],
      },
    });
    await user.click(screen.getByRole("radio", { name: /Cas critiques/ }));
    expect(screen.getByText(/entre le seuil limite \(42\) et le seuil \(45\)/)).toBeInTheDocument();
  });

  it("ouvre la séance après confirmation", async () => {
    const user = userEvent.setup();
    ouvrirSeance.mockResolvedValue({ ok: true, valeur: { ...DELIBERATION, statut: "EN_SEANCE" } });
    afficher();

    await user.click(screen.getByRole("button", { name: /Ouvrir la séance/ }));
    await user.click(await screen.findByRole("button", { name: "Ouvrir la séance" }));

    expect(ouvrirSeance).toHaveBeenCalledWith(1);
  });

  it("ne propose ni relance ni ouverture une fois la séance ouverte", () => {
    afficher({ deliberation: { ...DELIBERATION, statut: "EN_SEANCE" } });
    expect(screen.queryByRole("button", { name: /Relancer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ouvrir la séance/ })).not.toBeInTheDocument();
  });

  it("ne propose rien sans permission", () => {
    afficher({ peutLancer: false, peutOuvrirSeance: false });
    expect(screen.queryByRole("button", { name: /Relancer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ouvrir la séance/ })).not.toBeInTheDocument();
  });

  it("invite à lancer la pré-délibération quand rien n'est calculé", () => {
    afficher({
      deliberation: { ...DELIBERATION, statut: "EN_PREPARATION", parametres: null, regles: [] },
      situations: [],
    });
    expect(screen.getByText("Aucune proposition calculée")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Lancer la pré-délibération/ })).toBeEnabled();
  });
});
