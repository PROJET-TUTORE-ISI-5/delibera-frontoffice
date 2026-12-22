import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DeliberationVue, SituationVue } from "@/modules/deliberation/types";

import type { ProcesVerbalVue } from "../types";
import { EcranProcesVerbaux } from "./ecran-proces-verbaux";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/client", () => ({
  api: {
    url: (chemin: string, p?: Record<string, string>) =>
      `/app/api/v1${chemin}${p ? `?${new URLSearchParams(p)}` : ""}`,
    get: () => new Promise(() => {}),
  },
}));
const genererPV = vi.fn();
const signerPV = vi.fn();
vi.mock("../actions", () => ({
  genererPV: (...a: unknown[]) => genererPV(...a),
  signerPV: (...a: unknown[]) => signerPV(...a),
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

const PV: ProcesVerbalVue = {
  id: 7,
  deliberationId: 3,
  numero: "ECO-PV-2026-0003",
  version: 1,
  projet: false,
  dateGeneration: "2026-07-03T12:35:00",
  generePar: "Session Exemple",
  taille: 1200,
  empreinteSha256: "a".repeat(64),
  empreinteContenu: "b".repeat(64),
  dateSignature: null,
  signePar: null,
};

const situation = (etatRetenu: SituationVue["etatRetenu"]) => ({ etatRetenu }) as SituationVue;
const SITUATIONS = [situation("ADMIS"), situation("ADMIS_APRES_RATTRAPAGE"), situation("AJOURNE")];

function afficher(props: Partial<Parameters<typeof EcranProcesVerbaux>[0]> = {}) {
  render(
    <EcranProcesVerbaux
      deliberation={D}
      pvs={[PV]}
      situations={SITUATIONS}
      peutGenerer
      peutSigner={false}
      fuseau="Africa/Douala"
      {...props}
    />,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("EcranProcesVerbaux", () => {
  it("télécharge le PV et les listes par le relais", () => {
    afficher();
    expect(screen.getByRole("link", { name: /Télécharger le PV/ })).toHaveAttribute(
      "href",
      "/app/api/v1/proces-verbaux/7/fichier",
    );
    expect(screen.getByRole("link", { name: "Admis en XLSX" })).toHaveAttribute(
      "href",
      "/app/api/v1/deliberations/3/listes?etat=ADMIS&format=xlsx",
    );
    expect(screen.getByText("2 étudiant(s), dont 1 après rattrapage")).toBeVisible();
  });

  it("n'offre la signature qu'au président, avec confirmation", async () => {
    afficher();
    expect(screen.queryByRole("button", { name: /Enregistrer la signature/ })).toBeNull();
    signerPV.mockResolvedValue({ ok: true, valeur: { ...PV, version: 1 } });
    afficher({ peutSigner: true });
    await userEvent.click(screen.getByRole("button", { name: /Enregistrer la signature/ }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la signature" }));
    expect(signerPV).toHaveBeenCalledWith(7);
  });

  it("ne signe pas un projet et cache les listes avant la clôture", () => {
    afficher({
      deliberation: { ...D, statut: "ROUVERTE" },
      pvs: [{ ...PV, projet: true }],
      peutSigner: true,
    });
    expect(screen.queryByRole("button", { name: /Enregistrer la signature/ })).toBeNull();
    expect(screen.getByText("Disponibles après la clôture de la délibération.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Admis en PDF" })).toBeNull();
  });

  it("propose de générer le premier PV", async () => {
    genererPV.mockResolvedValue({ ok: true, valeur: PV });
    afficher({ pvs: [] });
    await userEvent.click(screen.getByRole("button", { name: /Générer le PV/ }));
    expect(genererPV).toHaveBeenCalledWith(3);
  });

  it("en consultation seule : ni génération ni listes", () => {
    afficher({ peutGenerer: false });
    expect(screen.queryByRole("button", { name: /Générer/ })).toBeNull();
    expect(screen.queryByText("Listes par décision")).toBeNull();
  });
});
