import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DeliberationVue, LigneRattrapage, RattrapageVue } from "../types";
import { EcranRattrapage } from "./ecran-rattrapage";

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
const enregistrerNotesRattrapage = vi.fn();
const confirmerNoteRattrapage = vi.fn();
const exclureNoteRattrapage = vi.fn();
vi.mock("../actions-rattrapage", () => ({
  enregistrerNotesRattrapage: (...a: unknown[]) => enregistrerNotesRattrapage(...a),
  confirmerNoteRattrapage: (...a: unknown[]) => confirmerNoteRattrapage(...a),
  exclureNoteRattrapage: (...a: unknown[]) => exclureNoteRattrapage(...a),
}));
const lancerPreDeliberation = vi.fn();
vi.mock("../actions", () => ({
  lancerPreDeliberation: (...a: unknown[]) => lancerPreDeliberation(...a),
}));

const D: DeliberationVue = {
  id: 1,
  anneeId: 2,
  anneeCode: "2026-2027",
  anneeStatut: "OUVERTE",
  niveauId: 11,
  niveauCode: "ING1",
  cycleId: 1,
  cycleLibelle: "Cycle Ingénieur",
  statut: "PRE_DELIBEREE",
  parametres: { id: 5, version: 1 },
  regles: [],
  jury: [],
  datePreDeliberation: "2026-12-18T17:05:00",
  dateSeance: null,
  dateCloture: null,
  datePublication: null,
  verrou: 0,
};

function ligne(l: Partial<LigneRattrapage>): LigneRattrapage {
  return {
    inscriptionPedagogiqueId: 1,
    inscriptionAnnuelleId: 10,
    matricule: "ETU-0001",
    nom: "EXEMPLE",
    prenom: "Alice",
    codeUE: "ISI1103",
    codeEC: "ISI1103-2",
    libelleEC: "Analyse 1",
    noteSessionNormale: 7,
    acquisSessionNormale: false,
    noteId: null,
    noteRattrapage: null,
    statut: null,
    dateSaisie: null,
    etat: "A_SAISIR",
    ...l,
  };
}

const LIGNES = [
  ligne({}),
  ligne({
    inscriptionPedagogiqueId: 2,
    matricule: "ETU-0002",
    prenom: "Bruno",
    noteId: 20,
    noteRattrapage: 11.5,
    statut: "PRESENT",
    etat: "SAISIE",
    dateSaisie: "2026-12-18T19:00:00",
  }),
  ligne({
    inscriptionPedagogiqueId: 3,
    matricule: "ETU-0003",
    prenom: "Chloé",
    codeEC: "ISI1112-1",
    libelleEC: "Projet personnel",
    noteSessionNormale: 12,
    acquisSessionNormale: true,
    noteId: 30,
    noteRattrapage: 13,
    statut: "PRESENT",
    etat: "SIGNALEE",
  }),
];

const VUE: RattrapageVue = {
  deliberationId: 1,
  statut: "PRE_DELIBEREE",
  modifiable: true,
  calculDisponible: true,
  datePreDeliberation: "2026-12-18T17:05:00",
  notesApresCalcul: 1,
  lignes: LIGNES,
};

function afficher(vue: Partial<RattrapageVue> = {}, d: Partial<DeliberationVue> = {}) {
  return render(
    <EcranRattrapage
      deliberation={{ ...D, ...d }}
      rattrapage={{ ...VUE, ...vue }}
      peutRelancer
      fuseau="Africa/Douala"
    />,
  );
}

const champ = (matricule: string) =>
  screen.getByRole("textbox", { name: new RegExp(`Note de rattrapage de ${matricule}`) });

beforeEach(() => {
  enregistrerNotesRattrapage.mockReset();
  confirmerNoteRattrapage.mockReset();
  exclureNoteRattrapage.mockReset();
  lancerPreDeliberation.mockReset();
});

describe("écran « Résultats de rattrapage »", () => {
  it("affiche les compteurs, les bandeaux et les onglets", async () => {
    const user = userEvent.setup();
    afficher();
    expect(screen.getByText("Pré-délibération à relancer")).toBeInTheDocument();
    expect(
      screen.getByText("1 note porte sur un EC déjà validé en session normale"),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Toutes (3)" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Signalées (1)" }));
    expect(screen.getAllByRole("textbox", { name: /Note de rattrapage/ })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Confirmer" })).toBeInTheDocument();
  });

  it("refuse une note hors 0 à 20 puis enregistre les notes changées", async () => {
    const user = userEvent.setup();
    enregistrerNotesRattrapage.mockResolvedValue({
      ok: true,
      valeur: {
        ...VUE,
        lignes: [
          { ...LIGNES[0]!, noteId: 99, noteRattrapage: 12, statut: "PRESENT", etat: "SAISIE" },
          ...LIGNES.slice(1),
        ],
      },
    });
    afficher();
    await user.type(champ("ETU-0001"), "21");
    expect(screen.getByText("Note hors 0 à 20")).toBeInTheDocument();
    expect(screen.getByText("1 note à corriger")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enregistrer 0 note" })).toBeDisabled();

    await user.clear(champ("ETU-0001"));
    await user.type(champ("ETU-0001"), "12");
    await user.clear(champ("ETU-0002"));
    await user.type(champ("ETU-0002"), "abs");
    await user.click(screen.getByRole("button", { name: "Enregistrer 2 notes" }));
    expect(enregistrerNotesRattrapage).toHaveBeenCalledWith(1, [
      { inscriptionPedagogiqueId: 1, valeur: 12, statut: "PRESENT" },
      { inscriptionPedagogiqueId: 2, valeur: null, statut: "ABSENT" },
    ]);
  });

  it("annule les modifications", async () => {
    const user = userEvent.setup();
    afficher();
    await user.type(champ("ETU-0001"), "14");
    await user.click(screen.getByRole("button", { name: "Annuler les modifications" }));
    expect(champ("ETU-0001")).toHaveValue("");
  });

  it("confirme une note signalée", async () => {
    const user = userEvent.setup();
    confirmerNoteRattrapage.mockResolvedValue({
      ok: true,
      valeur: { ...VUE, lignes: [LIGNES[0]!, LIGNES[1]!, { ...LIGNES[2]!, etat: "CONFIRMEE" }] },
    });
    afficher();
    await user.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(confirmerNoteRattrapage).toHaveBeenCalledWith(1, 30);
    expect(await screen.findByText("Confirmée")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exclure" })).toBeInTheDocument();
  });

  it("affiche l'erreur de l'API", async () => {
    const user = userEvent.setup();
    exclureNoteRattrapage.mockResolvedValue({
      ok: false,
      code: "RATTRAPAGE_CLOS",
      message: "La séance est ouverte.",
    });
    afficher();
    await user.click(screen.getByRole("button", { name: "Exclure" }));
    expect(await screen.findByText("La séance est ouverte.")).toBeInTheDocument();
  });

  it("passe en lecture seule une fois la séance ouverte", () => {
    afficher(
      { statut: "EN_SEANCE", modifiable: false },
      { statut: "EN_SEANCE", dateSeance: "2026-12-20T08:00:00" },
    );
    expect(screen.getByText(/est en séance depuis le/)).toBeInTheDocument();
    expect(screen.queryByText("Pré-délibération à relancer")).not.toBeInTheDocument();
    expect(champ("ETU-0001")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmer" })).not.toBeInTheDocument();
    const statut = screen.getAllByRole("row").find((r) => within(r).queryByText("ETU-0003"));
    expect(within(statut!).getByText("EC déjà validé")).toBeInTheDocument();
  });

  it("relance la pré-délibération", async () => {
    const user = userEvent.setup();
    lancerPreDeliberation.mockResolvedValue({ ok: true, valeur: { situations: 2 } });
    afficher();
    await user.click(screen.getByRole("button", { name: "Relancer la pré-délibération" }));
    expect(lancerPreDeliberation).toHaveBeenCalledWith(1);
    expect(await screen.findByRole("button", { name: /Enregistrer/ })).toBeInTheDocument();
    expect(screen.queryByText("Pré-délibération à relancer")).not.toBeInTheDocument();
  });

  it("invite à lancer la pré-délibération", () => {
    afficher({ calculDisponible: false, lignes: [], notesApresCalcul: 0 });
    expect(screen.getByText("Notes attendues inconnues")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Suivi de la délibération" })).toHaveAttribute(
      "href",
      "/deliberations/1",
    );
  });
});
