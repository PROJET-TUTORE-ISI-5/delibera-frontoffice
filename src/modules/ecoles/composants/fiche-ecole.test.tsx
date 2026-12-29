import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FicheEcole as Fiche } from "../types";
import { FicheEcole } from "./fiche-ecole";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const modifierEcole = vi.fn();
const inviterAdministrateur = vi.fn();
const remplacerAdministrateur = vi.fn();
const renvoyerLienAdministrateur = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

vi.mock("../actions", () => ({
  modifierEcole: (...args: unknown[]) => modifierEcole(...args),
  reactiverEcole: vi.fn(),
  suspendreEcole: vi.fn(),
  inviterAdministrateur: (...args: unknown[]) => inviterAdministrateur(...args),
  remplacerAdministrateur: (...args: unknown[]) => remplacerAdministrateur(...args),
  renvoyerLienAdministrateur: (...args: unknown[]) => renvoyerLienAdministrateur(...args),
}));

const FICHE: Fiche = {
  ecole: {
    id: 3,
    code: "EDT",
    nom: "École de test",
    sigle: "EDT",
    statut: "SUSPENDUE",
    dateAdhesion: "2026-09-01",
    fuseauHoraire: "Africa/Douala",
    doubleAuthentification: false,
  },
  administrateur: {
    id: 30,
    prenom: "Admin",
    nom: "Fictif",
    email: "admin@edt.exemple.test",
    statut: "ACTIF",
    derniereConnexion: null,
    applicationEnregistree: false,
    enAttente: false,
  },
  utilisation: {
    comptes: { actifs: 4, enAttenteActivation: 0, desactives: 0, total: 4 },
    connexions30Jours: 0,
    deliberationsParStatut: {},
    volumeDocumentsOctets: 0,
    sourcesEnAttente: ["Délibérations (M7)", "Documents (M8)"],
  },
  historique: [
    {
      action: "ECOLE_SUSPENDUE",
      date: "2026-10-01T09:00:00Z",
      motif: "Fin de la période d’essai (données fictives).",
    },
    { action: "ECOLE_CREEE", date: "2026-09-01T08:00:00Z" },
  ],
};

const ACTIVE: Fiche = {
  ...FICHE,
  ecole: { ...FICHE.ecole, statut: "ACTIVE" },
  historique: [{ action: "ECOLE_CREEE", date: "2026-09-01T08:00:00Z" }],
};

const EN_ATTENTE: Fiche = {
  ...ACTIVE,
  administrateurs: [
    { ...FICHE.administrateur!, id: 30 },
    {
      id: 31,
      prenom: "Paul",
      nom: "Erreur",
      email: "paul@edt.exmple.test",
      statut: "EN_ATTENTE_ACTIVATION",
      derniereConnexion: null,
      applicationEnregistree: false,
      enAttente: true,
    },
  ],
};

describe("FicheEcole", () => {
  it("signale la suspension avec sa date et son motif, et ne propose que la réactivation", () => {
    render(<FicheEcole fiche={FICHE} />);
    const bandeau = screen.getByRole("note");
    expect(within(bandeau).getByText("Suspendue depuis le 01/10/2026")).toBeInTheDocument();
    expect(bandeau).toHaveTextContent("Motif : Fin de la période d’essai (données fictives).");
    expect(screen.getByRole("button", { name: "Réactiver l’école" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Suspendre l’école" })).not.toBeInTheDocument();
  });

  it("propose de suspendre une école active, sans bandeau", () => {
    render(<FicheEcole fiche={ACTIVE} />);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Suspendre l’école" })).toBeInTheDocument();
  });

  it("n'envoie à l'API que les champs modifiés", async () => {
    modifierEcole.mockResolvedValue({ ok: true });
    render(<FicheEcole fiche={ACTIVE} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifier" }));
    const dialogue = await screen.findByRole("dialog");
    const nom = within(dialogue).getByLabelText(/Nom de l’école/);
    await userEvent.clear(nom);
    await userEvent.type(nom, "École renommée");
    await userEvent.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));
    expect(modifierEcole).toHaveBeenCalledWith(3, { nom: "École renommée" });
  });

  it("affiche le refus de l'API sous le nom", async () => {
    modifierEcole.mockResolvedValue({
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: { nom: "Le nom est obligatoire." },
    });
    render(<FicheEcole fiche={ACTIVE} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifier" }));
    const dialogue = await screen.findByRole("dialog");
    await userEvent.type(within(dialogue).getByLabelText(/Nom de l’école/), " bis");
    await userEvent.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));
    expect(await within(dialogue).findByText("Le nom est obligatoire.")).toBeInTheDocument();
  });

  describe("administrateurs (décision 0045)", () => {
    it("ne propose de remplacer ou de renvoyer le lien qu'à un administrateur en attente", () => {
      render(<FicheEcole fiche={EN_ATTENTE} />);
      expect(screen.getByRole("button", { name: "Remplacer Paul Erreur" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Renvoyer le lien à Paul Erreur" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Remplacer Admin Fictif" })).toBeNull();
      expect(screen.getByText("En attente d’activation")).toBeInTheDocument();
    });

    it("corrige l'adresse d'un administrateur en attente", async () => {
      remplacerAdministrateur.mockResolvedValue({ ok: true });
      render(<FicheEcole fiche={EN_ATTENTE} />);
      await userEvent.click(screen.getByRole("button", { name: "Remplacer Paul Erreur" }));
      const dialogue = await screen.findByRole("dialog");
      const email = within(dialogue).getByLabelText(/Adresse e-mail/);
      await userEvent.clear(email);
      await userEvent.type(email, "paul@edt.exemple.test");
      await userEvent.click(within(dialogue).getByRole("button", { name: "Remplacer" }));
      expect(remplacerAdministrateur).toHaveBeenCalledWith(3, 31, {
        prenom: "Paul",
        nom: "Erreur",
        email: "paul@edt.exemple.test",
      });
    });

    it("renvoie le lien sans ouvrir de dialogue", async () => {
      renvoyerLienAdministrateur.mockResolvedValue({ ok: true });
      render(<FicheEcole fiche={EN_ATTENTE} />);
      await userEvent.click(screen.getByRole("button", { name: "Renvoyer le lien à Paul Erreur" }));
      expect(renvoyerLienAdministrateur).toHaveBeenCalledWith(3, 31);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("invite un administrateur de plus et affiche le refus de l'API sous l'adresse", async () => {
      inviterAdministrateur.mockResolvedValue({
        ok: false,
        message: "Certaines informations sont invalides.",
        erreurs: { email: "Ce compte est déjà dans l’école." },
      });
      render(<FicheEcole fiche={ACTIVE} />);
      await userEvent.click(screen.getByRole("button", { name: "Inviter un administrateur" }));
      const dialogue = await screen.findByRole("dialog");
      await userEvent.type(within(dialogue).getByLabelText(/Prénom/), "Lina");
      await userEvent.type(within(dialogue).getByLabelText(/^Nom/), "Seconde");
      await userEvent.type(within(dialogue).getByLabelText(/Adresse e-mail/), "Lina@EDT.test");
      await userEvent.click(within(dialogue).getByRole("button", { name: "Inviter" }));
      expect(inviterAdministrateur).toHaveBeenCalledWith(3, {
        prenom: "Lina",
        nom: "Seconde",
        email: "lina@edt.test",
      });
      expect(
        await within(dialogue).findByText("Ce compte est déjà dans l’école."),
      ).toBeInTheDocument();
    });
  });
});
