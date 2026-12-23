import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DeliberationVue, ReclamationVue } from "../types";
import { EcranReclamations } from "./ecran-reclamations";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/ui/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
const demanderReouverture = vi.fn();
const autoriserReouverture = vi.fn();
const cloturerReclamation = vi.fn();
vi.mock("../actions-reclamations", () => ({
  demanderReouverture: (...a: unknown[]) => demanderReouverture(...a),
  autoriserReouverture: (...a: unknown[]) => autoriserReouverture(...a),
  cloturerReclamation: (...a: unknown[]) => cloturerReclamation(...a),
  enregistrerReclamation: vi.fn(),
  chargerEcsContestables: vi.fn(),
}));

const D: DeliberationVue = {
  id: 3,
  anneeId: 1,
  anneeCode: "2025-2026",
  anneeStatut: "OUVERTE",
  niveauId: 11,
  niveauCode: "ING1",
  cycleId: 1,
  cycleLibelle: "Cycle Ingénieur",
  statut: "CLOTUREE",
  parametres: { id: 5, version: 1 },
  regles: [],
  jury: [],
  datePreDeliberation: "2026-07-02T09:00:00",
  dateSeance: "2026-07-03T08:00:00",
  dateCloture: "2026-07-03T12:30:00",
  datePublication: "2026-07-04",
  verrou: 0,
};

function reclamation(r: Partial<ReclamationVue>): ReclamationVue {
  return {
    id: 1,
    numero: "REC-2026-001",
    deliberationId: 3,
    inscriptionAnnuelleId: 301,
    matricule: "ETU-0001",
    nom: "EXEMPLE",
    prenom: "Alice",
    resultatEcId: null,
    ec: null,
    objet: "Contestation de la décision",
    motif: "Exemple fictif",
    dateDepot: "2026-07-05",
    statut: "RECUE",
    issue: null,
    dateCloture: null,
    enregistreePar: "Session Exemple",
    motifDemande: null,
    dateDemande: null,
    demandeePar: null,
    motifReouverture: null,
    dateReouverture: null,
    autoriseePar: null,
    verrou: 0,
    ...r,
  };
}

const LISTE = [
  reclamation({}),
  reclamation({
    id: 2,
    numero: "REC-2026-002",
    nom: "MODELE",
    statut: "REJETEE",
    issue: "Barème conforme",
    dateCloture: "2026-07-06T10:00:00",
  }),
];

function afficher(props: Partial<Parameters<typeof EcranReclamations>[0]> = {}) {
  render(
    <EcranReclamations
      deliberation={D}
      reclamations={LISTE}
      situations={[]}
      peutTraiter
      peutAutoriser={false}
      fuseau="Africa/Douala"
      {...props}
    />,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("EcranReclamations", () => {
  it("compte les réclamations et filtre les closes", async () => {
    afficher();
    expect(screen.getByRole("button", { name: /Enregistrer une réclamation/ })).toBeVisible();
    expect(screen.getByText("REC-2026-001")).toBeVisible();
    await userEvent.click(screen.getByRole("radio", { name: /Closes \(1\)/ }));
    expect(screen.queryByText("REC-2026-001")).toBeNull();
    expect(screen.getByText("Barème conforme")).toBeVisible();
  });

  it("compte les jours restants du délai de réclamation (décision 0033)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-08T09:00:00Z"));
    try {
      afficher({
        deliberation: { ...D, delaiReclamationJours: 7, finDelaiReclamation: "2026-07-11" },
      });
      expect(
        screen.getByText(/Délai ouvert jusqu’au 11\/07\/2026 · 3 jours restants/),
      ).toBeInTheDocument();
      expect(screen.getByText(/7 jours après la publication/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("demande la réouverture d'une réclamation reçue, motif obligatoire", async () => {
    demanderReouverture.mockResolvedValue({ ok: true, valeur: {} });
    afficher();
    await userEvent.click(screen.getByText("REC-2026-001"));
    await userEvent.click(screen.getByRole("button", { name: "Demander la réouverture" }));
    await userEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));
    expect(screen.getByText("Le motif est obligatoire.")).toBeVisible();
    expect(demanderReouverture).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Motif/), "Erreur de saisie");
    await userEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));
    expect(demanderReouverture).toHaveBeenCalledWith(1, "Erreur de saisie");
  });

  it("n'autorise l'acceptation qu'après réouverture et nouvelle clôture", async () => {
    afficher();
    await userEvent.click(screen.getByText("REC-2026-001"));
    await userEvent.click(screen.getByRole("button", { name: "Clore la réclamation" }));
    expect(screen.getByRole("radio", { name: "Acceptée" })).toBeDisabled();
  });

  it("propose au président d'autoriser une demande en attente", async () => {
    autoriserReouverture.mockResolvedValue({ ok: true, valeur: {} });
    const enAttente = reclamation({
      statut: "EN_INSTRUCTION",
      motifDemande: "Erreur",
      dateDemande: "2026-07-06T09:00:00",
      demandeePar: "Session Exemple",
    });
    afficher({ reclamations: [enAttente], peutTraiter: false, peutAutoriser: true });
    expect(screen.getByText("Réouverture demandée")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Enregistrer une réclamation/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Instruire la demande" }));
    await userEvent.click(screen.getByRole("button", { name: "Autoriser la réouverture" }));
    await userEvent.type(screen.getByLabelText(/Motif/), "Confirmée");
    await userEvent.click(screen.getByRole("button", { name: "Autoriser la réouverture" }));
    expect(autoriserReouverture).toHaveBeenCalledWith(3, 1, "Confirmée");
  });
});
