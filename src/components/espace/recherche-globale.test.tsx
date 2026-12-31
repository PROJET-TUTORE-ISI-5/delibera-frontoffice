import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ROUTES } from "@/lib/routes";
import { RESULTATS_VIDES, type ResultatsRecherche } from "@/modules/recherche/types";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const actions = vi.hoisted(() => ({ rechercher: vi.fn() }));
vi.mock("@/modules/recherche/actions", () => actions);

import { RechercheGlobale } from "./recherche-globale";

const RESULTATS: ResultatsRecherche = {
  ...RESULTATS_VIDES,
  etudiants: [
    {
      id: 301,
      matricule: "ETU-0002",
      nomComplet: "Bruno Exemple",
      deliberationId: 12,
      situationId: 4501,
      anneeCode: "2026-2027",
      niveauCode: "ING1",
    },
    {
      id: 302,
      matricule: "ETU-0009",
      nomComplet: "Bruna Essai",
      deliberationId: null,
      situationId: null,
      anneeCode: null,
      niveauCode: null,
    },
  ],
  reclamations: [
    {
      id: 88,
      numero: "REC-2026-2027-0001",
      deliberationId: 12,
      matricule: "ETU-0002",
      nomComplet: "Bruno Exemple",
      statut: "RECUE",
      anneeCode: "2026-2027",
      niveauCode: "ING1",
    },
  ],
};

const HREFS = [ROUTES.accueil, ROUTES.deliberations, ROUTES.importation];

describe("RechercheGlobale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.rechercher.mockResolvedValue({ ok: true, valeur: RESULTATS });
  });

  it("s'ouvre par Ctrl+K et ne propose que les pages du menu de l'utilisateur", async () => {
    const user = userEvent.setup();
    render(<RechercheGlobale hrefs={HREFS} ecole />);

    await user.keyboard("{Control>}k{/Control}");

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Délibérations" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Journal d’audit" })).not.toBeInTheDocument();
    // Le filtre des pages ignore les accents
    await user.type(screen.getByRole("combobox"), "deli");
    expect(screen.getByRole("option", { name: "Délibérations" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Import/ })).not.toBeInTheDocument();
  });

  it("interroge l'API une fois la frappe finie et ouvre le dossier de l'étudiant", async () => {
    // Étant donné la palette ouverte
    const user = userEvent.setup();
    render(<RechercheGlobale hrefs={HREFS} ecole />);
    await user.click(screen.getByRole("button", { name: "Rechercher (Ctrl+K)" }));

    // Quand on tape « bruno »
    await user.type(screen.getByRole("combobox"), "bruno");

    // Alors une seule demande part, pour le texte complet, et les rubriques s'affichent
    expect(
      await screen.findByRole("option", { name: /^Bruno Exemple.*ETU-0002 · ING1 2026-2027/ }),
    );
    expect(actions.rechercher).toHaveBeenCalledTimes(1);
    expect(actions.rechercher).toHaveBeenCalledWith("bruno");
    expect(screen.getByRole("option", { name: /REC-2026-2027-0001/ })).toBeInTheDocument();
    // Un étudiant sans dossier visible n'ouvre rien
    expect(screen.getByRole("option", { name: /Bruna Essai/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    // Et choisir l'étudiant ouvre son dossier
    await user.click(
      screen.getByRole("option", { name: /^Bruno Exemple.*ETU-0002 · ING1 2026-2027/ }),
    );
    expect(push).toHaveBeenCalledWith("/deliberations/12/dossiers/4501");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("garde les pages et explique l'échec de la recherche", async () => {
    actions.rechercher.mockResolvedValue({ ok: false, message: "La recherche n’a pas abouti." });
    const user = userEvent.setup();
    render(<RechercheGlobale hrefs={HREFS} ecole />);
    await user.keyboard("{Meta>}k{/Meta}");
    await user.type(screen.getByRole("combobox"), "import");

    expect(await screen.findByRole("alert")).toHaveTextContent("La recherche n’a pas abouti.");
    expect(screen.getByRole("option", { name: /Import/ })).toBeInTheDocument();
  });

  it("n'interroge pas l'API pour un compte de la plateforme", async () => {
    const user = userEvent.setup();
    render(<RechercheGlobale hrefs={[ROUTES.plateforme]} ecole={false} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "bruno");
    await new Promise((r) => setTimeout(r, 400));
    expect(actions.rechercher).not.toHaveBeenCalled();
    expect(screen.getByText("Aucun résultat.")).toBeInTheDocument();
  });
});
