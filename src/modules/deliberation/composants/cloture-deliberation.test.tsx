import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DeliberationVue, SyntheseDeliberation } from "../types";
import type { ProcesVerbalVue } from "@/modules/documents/types";

import { ActionsCloture, BandeauCloture } from "./cloture-deliberation";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const chargerSynthese = vi.fn();
const validerDeliberation = vi.fn();
vi.mock("../actions-cloture", () => ({
  chargerSynthese: (...a: unknown[]) => chargerSynthese(...a),
  validerDeliberation: (...a: unknown[]) => validerDeliberation(...a),
  publierResultats: vi.fn(),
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
  statut: "EN_SEANCE",
  parametres: { id: 5, version: 2 },
  regles: [],
  jury: [],
  datePreDeliberation: "2026-12-18T17:05:00",
  dateSeance: "2026-12-19T08:00:00",
  dateCloture: null,
  datePublication: null,
  verrou: 0,
};

const SYNTHESE: SyntheseDeliberation = {
  deliberationId: 1,
  statut: "EN_SEANCE",
  inscrits: 3,
  situations: 3,
  parResultat: { ADMIS: 2, AJOURNE: 1 },
  decisionsJury: 1,
  relevements: 0,
  enAttente: [],
  sansSituation: [],
  validable: true,
};

function afficher(props: Partial<Parameters<typeof ActionsCloture>[0]> = {}) {
  const onTermine = vi.fn();
  const onVoirEnAttente = vi.fn();
  render(
    <ActionsCloture
      deliberation={D}
      peutValider
      peutPublier
      onTermine={onTermine}
      onVoirEnAttente={onVoirEnAttente}
      {...props}
    />,
  );
  return { onTermine, onVoirEnAttente };
}

beforeEach(() => {
  chargerSynthese.mockReset();
  validerDeliberation.mockReset();
});

describe("validation et clôture", () => {
  it("liste les dossiers en attente et mène au tableau filtré", async () => {
    const user = userEvent.setup();
    chargerSynthese.mockResolvedValue({
      ok: true,
      valeur: {
        ...SYNTHESE,
        validable: false,
        enAttente: [
          {
            inscriptionAnnuelleId: 9,
            situationId: 19,
            matricule: "ETU-0003",
            nom: "DIMA",
            prenom: "Grâce",
          },
        ],
      },
    });
    const { onVoirEnAttente } = afficher();
    await user.click(screen.getByRole("button", { name: "Valider et clôturer" }));
    expect(
      await screen.findByText("La délibération ne peut pas être clôturée"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Statuer" })).toHaveAttribute(
      "href",
      "/deliberations/1/dossiers/19",
    );
    await user.click(screen.getByRole("button", { name: "Voir les 1 dossier(s)" }));
    expect(onVoirEnAttente).toHaveBeenCalled();
    expect(validerDeliberation).not.toHaveBeenCalled();
  });

  it("montre la synthèse puis valide", async () => {
    const user = userEvent.setup();
    chargerSynthese.mockResolvedValue({ ok: true, valeur: SYNTHESE });
    validerDeliberation.mockResolvedValue({ ok: true, valeur: { acquisEnregistres: 12 } });
    const { onTermine } = afficher();
    await user.click(screen.getByRole("button", { name: "Valider et clôturer" }));
    expect(await screen.findByText("Valider et clôturer la délibération ?")).toBeInTheDocument();
    expect(screen.getByText("Admis").nextSibling).toHaveTextContent("2");
    await user.click(screen.getAllByRole("button", { name: "Valider et clôturer" }).at(-1)!);
    expect(validerDeliberation).toHaveBeenCalledWith(1);
    expect(onTermine).toHaveBeenCalled();
  });

  it("ne propose rien à qui n'est pas président, ni hors séance", () => {
    afficher({ peutValider: false });
    expect(screen.queryByRole("button", { name: "Valider et clôturer" })).not.toBeInTheDocument();
  });

  it("propose la publication une fois clôturée, puis l'annonce", () => {
    const close = { ...D, statut: "CLOTUREE" as const, dateCloture: "2026-12-20T10:00:00" };
    afficher({ deliberation: close });
    expect(screen.getByRole("button", { name: "Publier les résultats" })).toBeInTheDocument();
    render(
      <BandeauCloture
        deliberation={{ ...close, datePublication: "2026-12-21" }}
        fuseau="Africa/Douala"
      />,
    );
    expect(screen.getByText(/Résultats publiés le/)).toBeInTheDocument();
  });

  it("annonce la fin du délai de réclamation et le PV signé (décision 0033)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-23T09:00:00Z"));
    try {
      const publiee = {
        ...D,
        statut: "CLOTUREE" as const,
        datePublication: "2026-12-21",
        delaiReclamationJours: 7,
        finDelaiReclamation: "2026-12-28",
      };
      const { rerender } = render(
        <BandeauCloture
          deliberation={publiee}
          fuseau="Africa/Douala"
          pvSigne={
            {
              version: 2,
              dateSignature: "2026-12-20T15:00:00",
              signePar: "Paule Exemple",
            } as ProcesVerbalVue
          }
        />,
      );
      expect(
        screen.getByText(/Fin du délai de réclamation : 28\/12\/2026 \(7 jours\)/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/PV version 2 signé le 20\/12\/2026 16:00 par Paule Exemple/),
      ).toBeInTheDocument();

      vi.setSystemTime(new Date("2026-12-29T09:00:00Z"));
      rerender(<BandeauCloture deliberation={{ ...publiee }} fuseau="Africa/Douala" />);
      expect(
        screen.getByText(/Délai de réclamation clos depuis le 28\/12\/2026/),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("nomme la réclamation qui a rouvert, sans limiter la correction à son dossier", () => {
    render(
      <BandeauCloture
        deliberation={{
          ...D,
          statut: "ROUVERTE",
          reouverture: {
            reclamationId: 4,
            numero: "REC-2026-2027-0001",
            inscriptionAnnuelleId: 102,
            matricule: "ETU-0002",
            nom: "EXEMPLE",
            prenom: "Bruno",
            dateReouverture: "2026-12-22T09:30:00",
            motif: "Copie vérifiée",
          },
        }}
        fuseau="Africa/Douala"
      />,
    );
    expect(
      screen.getByText("Délibération rouverte sur la réclamation REC-2026-2027-0001"),
    ).toBeInTheDocument();
    expect(screen.getByText(/ETU-0002 · EXEMPLE Bruno : Copie vérifiée/)).toBeInTheDocument();
    expect(screen.queryByText(/seul le dossier/)).not.toBeInTheDocument();
  });
});
