import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type {
  AnneeVue,
  ElementCatalogueVue,
  FiliereVue,
  MaquetteVue,
  Niveau,
  SemestreVue,
  SpecialiteVue,
} from "../types";
import { EditeurMaquette } from "./editeur-maquette";

// Radix et cmdk mesurent leurs contrôles : jsdom n'a ni ResizeObserver ni scrollIntoView.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const enregistrerMaquette = vi.fn();
vi.mock("../actions", () => ({
  enregistrerMaquette: (...args: unknown[]) => enregistrerMaquette(...args),
}));

const ANNEE: AnneeVue = {
  id: 2,
  code: "2026-2027",
  dateDebut: "2026-09-01",
  dateFin: "2027-07-31",
  statut: "OUVERTE",
};
const SEMESTRES: SemestreVue[] = [{ id: 201, anneeId: 2, libelle: "Semestre 1", rang: 1 }];
const ING = { id: 7, code: "ING", libelle: "Cycle Ingénieur" };
const ING1 = { id: 11, code: "ING1", libelle: "Ing 1" };
const ING3 = { id: 13, code: "ING3", libelle: "Ing 3" };
const NIVEAUX: Niveau[] = [ING1, ING3].map((n, i) => ({
  ...n,
  numero: i === 0 ? 1 : 3,
  diplomant: false,
  cycleId: ING.id,
  cycleCode: ING.code,
  cycleLibelle: ING.libelle,
  niveauSuivantId: null,
  niveauSuivantCode: null,
}));
const FILIERES: FiliereVue[] = [
  { id: 41, code: "TC", libelle: "Tronc commun", cycle: ING, niveaux: [ING1] },
  { id: 42, code: "ISI", libelle: "Informatique", cycle: ING, niveaux: [ING3] },
];
const SPECIALITES: SpecialiteVue[] = [
  {
    id: 51,
    code: "ISI-GL",
    libelle: "Génie logiciel",
    filiere: { id: 42, code: "ISI", libelle: "Informatique" },
  },
];
const UES: ElementCatalogueVue[] = [{ id: 71, code: "MATH101", libelle: "Mathématiques 1" }];
const ECS: ElementCatalogueVue[] = [{ id: 81, code: "ALG", libelle: "Algèbre" }];

/** UE programmée en Ing 1 : CC 40 % et SN 50 %, soit 90 % hors rattrapage. */
const MAQUETTE: MaquetteVue = {
  id: 91,
  ue: { id: 71, code: "MATH101", libelle: "Mathématiques 1" },
  niveau: ING1,
  semestre: { ...SEMESTRES[0]!, anneeCode: "2026-2027" },
  obligatoire: true,
  credits: 3,
  filieres: [{ id: 41, code: "TC", libelle: "Tronc commun" }],
  specialites: [],
  enseignements: [
    {
      id: 1,
      ec: { id: 81, code: "ALG", libelle: "Algèbre" },
      credits: 3,
      typesEvaluation: [
        { id: 1, nature: "CC", libelle: "Contrôle continu", pourcentage: 40 },
        { id: 2, nature: "SN", libelle: "Examen", pourcentage: 50 },
      ],
    },
  ],
};

function afficher(maquette?: MaquetteVue) {
  render(
    <EditeurMaquette
      maquette={maquette}
      annee={ANNEE}
      niveauId={ING1.id}
      semestres={SEMESTRES}
      niveaux={NIVEAUX}
      filieres={FILIERES}
      specialites={SPECIALITES}
      ues={UES}
      ecs={ECS}
      onFermer={() => {}}
    />,
  );
}

describe("EditeurMaquette", () => {
  it("ne propose pour une UE d'Ing 1 que les filières qui couvrent Ing 1 : pas ISI", () => {
    // Étant donné une nouvelle UE programmée en Ing 1
    afficher();
    // Alors le Tronc commun est proposé, pas ISI (qui couvre Ing 3)
    const filieres = screen.getByRole("group", { name: /Filières/ });
    expect(filieres).toHaveTextContent("Tronc commun");
    expect(filieres).not.toHaveTextContent("Informatique");
  });

  it("ne signale rien tant qu'aucun pourcentage n'est saisi", () => {
    afficher();
    expect(screen.queryByText(/au lieu de 100/)).not.toBeInTheDocument();
  });

  it("signale des pourcentages hors rattrapage qui ne font pas 100, sans bloquer l'envoi", async () => {
    enregistrerMaquette.mockResolvedValue({ ok: true, id: 91 });
    // Étant donné une UE dont les évaluations font 90 % hors rattrapage
    afficher(MAQUETTE);
    // Alors l'écran le signale
    expect(screen.getByRole("status")).toHaveTextContent("90 % au lieu de 100 %");
    // Et l'envoi part quand même : l'API juge
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(enregistrerMaquette).toHaveBeenCalledWith(
      91,
      expect.objectContaining({ ueId: "71", filiereIds: ["41"] }),
    );
  });

  it("ne signale plus rien quand les pourcentages font 100", async () => {
    afficher(MAQUETTE);
    const sn = screen.getByRole("textbox", { name: /Pourcentage 2 de l.EC 1/ });
    await userEvent.clear(sn);
    await userEvent.type(sn, "60");
    expect(screen.queryByText(/au lieu de 100/)).not.toBeInTheDocument();
  });

  it("affiche sous les filières le refus de l'API", async () => {
    enregistrerMaquette.mockResolvedValue({
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: { filiereIds: "La filière ne couvre pas ce niveau." },
    });
    afficher(MAQUETTE);
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("La filière ne couvre pas ce niveau.")).toBeInTheDocument();
  });
});
