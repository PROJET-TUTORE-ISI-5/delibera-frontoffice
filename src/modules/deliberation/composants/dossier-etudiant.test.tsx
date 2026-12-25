import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DossierVue } from "../types";
import { DossierEtudiant } from "./dossier-etudiant";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn() } }));
const statuer = vi.fn();
vi.mock("../actions-dossier", () => ({
  statuer: (...args: unknown[]) => statuer(...args),
  relever: vi.fn(),
  recalculer: vi.fn(),
}));

/** Dossier fictif à 42 crédits, à délibérer (T03). */
const DOSSIER: DossierVue = {
  deliberationId: 1,
  situation: {
    id: 11,
    propositionId: 21,
    inscriptionAnnuelleId: 31,
    matricule: "ETU-0003",
    nom: "FICTIF",
    prenom: "Étudiant",
    filiere: "TC",
    version: 1,
    creditsAnnuels: 42,
    creditsCumules: 42,
    creditsReputes: 0,
    detteTotale: 0,
    moyenne: 9.6,
    incomplete: false,
    etatPropose: "A_DELIBERER",
    explication: "Entre le seuil limite (42) et le seuil (45) : le jury statue.",
    regle: "ING-N1-N2",
    regleVersion: 1,
    etatDecide: null,
    etatRetenu: "A_DELIBERER",
    verrou: 4,
  },
  enVigueur: true,
  dateCalcul: "2026-12-18T17:05:00",
  ues: [
    {
      maquetteUeId: 500,
      code: "UE1",
      libelle: "Mathématiques",
      credits: 10,
      moyenne: 8.5,
      complete: true,
      valide: false,
      creditsAcquis: 7,
      ecs: [
        {
          resultatEcId: 3100,
          code: "EC11",
          libelle: "Mathématiques 1",
          credits: 3,
          noteEC: 8.5,
          noteRelevee: null,
          noteRetenue: 8.5,
          valide: false,
          eliminatoire: false,
          incomplet: false,
          creditsAcquis: 0,
        },
      ],
    },
  ],
  dettes: [],
  options: [
    {
      resultatEcId: 3100,
      ec: "EC11",
      noteActuelle: 8.5,
      noteCible: 10,
      pointsAjoutes: 1.5,
      creditsObtenus: 3,
      rang: 1,
    },
  ],
  uesPrioritaires: [
    { maquetteUeId: 500, ue: "UE1 Mathématiques", creditsApportes: 3, ecart: 1.5, rang: 1 },
  ],
  decision: null,
  relevements: [],
  versions: [
    {
      situationId: 11,
      numero: 1,
      enVigueur: true,
      dateCalcul: "2026-12-18T17:05:00",
      etatPropose: "A_DELIBERER",
      creditsAnnuels: 42,
    },
  ],
};

function afficher(props: Partial<Parameters<typeof DossierEtudiant>[0]> = {}) {
  return render(
    <DossierEtudiant
      dossier={DOSSIER}
      statut="EN_SEANCE"
      peutStatuer
      peutRecalculer={false}
      fuseau="Africa/Douala"
      {...props}
    />,
  );
}

/** Le bouton reste désactivé tant que l'envoi échoué n'est pas terminé. */
async function reessayer(user: ReturnType<typeof userEvent.setup>) {
  const bouton = await screen.findByRole("button", { name: "Réessayer maintenant" });
  await waitFor(() => expect(bouton).toBeEnabled());
  await user.click(bouton);
}

beforeEach(() => {
  statuer.mockReset();
  refresh.mockReset();
});

describe("dossier de l'étudiant", () => {
  it("affiche les options de relèvement d'un dossier à délibérer (T03)", () => {
    afficher();
    expect(screen.getByText("Options de relèvement")).toBeInTheDocument();
    expect(screen.getByText(/\+1,50 point\(s\), \+3 crédit\(s\)/)).toBeInTheDocument();
  });

  it("distingue la part des crédits cumulés réputée acquise (décision API 0040)", () => {
    const { rerender } = afficher();
    expect(screen.queryByText(/réputés acquis/)).not.toBeInTheDocument();
    rerender(
      <DossierEtudiant
        dossier={{
          ...DOSSIER,
          situation: { ...DOSSIER.situation, creditsCumules: 162, creditsReputes: 120 },
        }}
        statut="EN_SEANCE"
        peutStatuer
        peutRecalculer={false}
        fuseau="Africa/Douala"
      />,
    );
    expect(screen.getByText("dont 120 réputés acquis")).toBeInTheDocument();
  });

  it("n'offre « Statuer » qu'au jury de cette délibération", () => {
    afficher({ peutStatuer: false });
    expect(
      screen.queryByRole("button", { name: "Enregistrer la décision" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Relever" })).not.toBeInTheDocument();
  });

  it("n'offre aucune modification une fois la délibération clôturée", () => {
    afficher({ statut: "CLOTUREE" });
    expect(
      screen.queryByRole("button", { name: "Enregistrer la décision" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/lecture seule/)).toBeInTheDocument();
  });

  it("exige les UE et le motif pour « sous condition », sans rien envoyer", async () => {
    const user = userEvent.setup();
    afficher();
    await user.click(screen.getByRole("radio", { name: /Sous condition/ }));
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    expect(screen.getByText("Choisissez au moins une UE exigée.")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    expect(screen.getByText("Le motif est obligatoire.")).toBeInTheDocument();
    expect(statuer).not.toHaveBeenCalled();
  });

  it("envoie la décision avec le verrou lu", async () => {
    const user = userEvent.setup();
    statuer.mockResolvedValue({ ok: true, valeur: DOSSIER });
    afficher();
    await user.click(screen.getByRole("radio", { name: /Admis/ }));
    await user.type(screen.getByLabelText(/Motif/), "Progression nette");
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    expect(statuer).toHaveBeenCalledWith(21, {
      etat: "ADMIS",
      motif: "Progression nette",
      maquetteUeIds: [],
      verrou: 4,
    });
    expect(refresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("radio", { name: /Admis/ })).not.toBeChecked());
    expect(screen.getByLabelText(/Motif/)).toHaveValue("");
  });

  it("recharge le dossier sur un conflit et garde le motif", async () => {
    const user = userEvent.setup();
    statuer.mockResolvedValue({
      ok: false,
      code: "MODIFICATION_CONCURRENTE",
      message: "Le dossier a été modifié par quelqu’un d’autre : il a été rechargé.",
    });
    afficher();
    await user.click(screen.getByRole("radio", { name: /Ajourné/ }));
    await user.type(screen.getByLabelText(/Motif/), "Insuffisant");
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    expect(await screen.findByText(/modifié par quelqu’un d’autre/)).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByLabelText(/Motif/)).toHaveValue("Insuffisant");
  });

  it("garde la décision après une coupure et la renvoie", async () => {
    const user = userEvent.setup();
    statuer
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true, valeur: DOSSIER });
    afficher();
    await user.click(screen.getByRole("radio", { name: /Admis/ }));
    await user.type(screen.getByLabelText(/Motif/), "Progression nette");
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));

    expect(await screen.findByText(/Connexion perdue · nouvelle tentative dans 5 s/)).toBeVisible();
    expect(screen.getByLabelText(/Motif/)).toHaveValue("Progression nette");
    expect(screen.getByLabelText(/Motif/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enregistrer la décision" })).toBeDisabled();

    await reessayer(user);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(statuer).toHaveBeenCalledTimes(2);
    expect(statuer.mock.calls[1]).toEqual(statuer.mock.calls[0]);
    expect(screen.queryByText(/Connexion perdue/)).not.toBeInTheDocument();
  });

  it("prévient qu'une décision renvoyée a peut-être déjà été enregistrée", async () => {
    const user = userEvent.setup();
    statuer
      .mockResolvedValueOnce({ ok: false, code: "API_INJOIGNABLE", message: "Réseau indisponible" })
      .mockResolvedValueOnce({ ok: false, code: "MODIFICATION_CONCURRENTE", message: "Conflit" });
    afficher();
    await user.click(screen.getByRole("radio", { name: /Ajourné/ }));
    await user.type(screen.getByLabelText(/Motif/), "Insuffisant");
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    await reessayer(user);
    expect(await screen.findByText(/a peut-être déjà été enregistrée/)).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });
});
