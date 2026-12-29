import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AnneeEtudiant } from "../types";
import { EcranParcours } from "./ecran-parcours";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const deposerReclamation = vi.fn();
vi.mock("../actions", () => ({
  deposerReclamation: (...a: unknown[]) => deposerReclamation(...a),
}));

const PUBLIEE: AnneeEtudiant = {
  inscriptionAnnuelleId: 11,
  annee: "2025-2026",
  niveau: "ING1",
  niveauLibelle: "Ingénieur 1",
  filiere: null,
  publication: "PUBLIE",
  resultat: {
    deliberationId: 1,
    situationId: 101,
    etat: "SOUS_CONDITION",
    creditsAnnuels: 54,
    creditsCumules: 54,
    moyenne: 12.4,
    datePublication: "2026-12-20",
    finDelaiReclamation: "2026-12-30",
    reclamationPossible: true,
    ecs: [
      {
        resultatEcId: 1002,
        code: "MAT101",
        libelle: "Analyse",
        credits: 6,
        creditsAcquis: 0,
        note: 8.25,
      },
    ],
  },
};

const NON_PUBLIEE: AnneeEtudiant = {
  inscriptionAnnuelleId: 12,
  annee: "2026-2027",
  niveau: "ING2",
  niveauLibelle: "Ingénieur 2",
  filiere: "GI",
  publication: "NON_PUBLIE",
  resultat: null,
};

beforeEach(() => vi.clearAllMocks());

describe("EcranParcours", () => {
  it("montre le résultat publié et cache celui qui ne l'est pas", () => {
    render(<EcranParcours annees={[NON_PUBLIEE, PUBLIEE]} />);
    expect(
      screen.getByText("Les résultats de cette année ne sont pas encore publiés."),
    ).toBeInTheDocument();
    expect(screen.getByText("MAT101")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Relevé de notes (PDF)" })).toHaveAttribute(
      "href",
      "/app/api/etudiant/releve/101",
    );
    expect(screen.getByText("Jusqu’au 30/12/2026")).toBeInTheDocument();
  });

  it("dépose une réclamation sur un EC", async () => {
    deposerReclamation.mockResolvedValue({
      ok: true,
      reclamation: { id: 1, numero: "REC-0001" },
    });
    render(<EcranParcours annees={[PUBLIEE]} />);
    await userEvent.click(screen.getByRole("button", { name: "Déposer une réclamation" }));
    const dialogue = await screen.findByRole("dialog");
    await userEvent.type(within(dialogue).getByLabelText(/Objet/), "Note d'analyse");
    await userEvent.type(within(dialogue).getByLabelText(/Motif/), "Copie mal corrigée");
    await userEvent.click(within(dialogue).getByRole("button", { name: "Déposer" }));
    expect(deposerReclamation).toHaveBeenCalledWith({
      situationId: 101,
      resultatEcId: undefined,
      objet: "Note d'analyse",
      motif: "Copie mal corrigée",
    });
    expect(await within(dialogue).findByText("Réclamation REC-0001 déposée.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("n'offre pas la réclamation une fois le délai passé", () => {
    render(
      <EcranParcours
        annees={[{ ...PUBLIEE, resultat: { ...PUBLIEE.resultat!, reclamationPossible: false } }]}
      />,
    );
    expect(screen.queryByRole("button", { name: "Déposer une réclamation" })).toBeNull();
    expect(screen.getByText("Le délai de réclamation est passé.")).toBeInTheDocument();
  });
});
