import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErreurApi } from "@/lib/api/probleme";

import type { ApercuImport, LigneCorrigee, PageLignes } from "../types";
import { AssistantImport } from "./assistant-import";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};
vi.mock("@/components/ui/toast", () => ({ toast: { success: vi.fn() } }));

const analyser = vi.fn();
const valider = vi.fn();
const lireLignes = vi.fn();
const corriger = vi.fn();
vi.mock("../api", () => ({
  analyser: (...args: unknown[]) => analyser(...args),
  valider: (...args: unknown[]) => valider(...args),
  lireLignes: (...args: unknown[]) => lireLignes(...args),
  corriger: (...args: unknown[]) => corriger(...args),
  urlModele: (type: string, format = "XLSX") =>
    `/app/api/v1/imports/modeles/${type}?format=${format}`,
}));

const ANNEES = [{ id: 51, code: "2026-2027" }];

/** Aperçu fictif : 10 lignes, la ligne 3 en anomalie (deux motifs). */
function apercu(surcharge: Partial<ApercuImport> = {}): ApercuImport {
  return {
    id: 1001,
    type: "NOTES",
    nomFichier: "notes-fictives.csv",
    anneeId: 51,
    colonnesFichier: ["matricule", "note"],
    colonnesModele: [
      { nom: "matricule", description: "Matricule", obligatoire: true, exemple: "ETU-0001" },
      { nom: "note", description: "Note sur 20", obligatoire: false, exemple: "12.50" },
    ],
    correspondance: { matricule: "matricule", note: "note" },
    colonnesManquantes: [],
    premieresLignes: [
      { numero: 2, valeurs: ["ETU-0001", "12.00"] },
      { numero: 3, valeurs: ["", "abc"] },
      { numero: 4, valeurs: ["ETU-0003", "9.50"] },
    ],
    nbLignes: 10,
    anomalies: [
      { ligne: 3, colonne: "matricule", code: "VALEUR_OBLIGATOIRE", message: "Matricule absent." },
      { ligne: 3, colonne: "note", code: "NOMBRE_INVALIDE", message: "Note non numérique." },
    ],
    dejaImporte: false,
    expireLe: "2099-01-01T00:00:00",
    nbCorrections: 0,
    ...surcharge,
  };
}

/** Page de lignes rendue par l'API (GET /imports/{id}/lignes). */
function page(content: LigneCorrigee[]): PageLignes {
  return { content, number: 0, size: 50, totalElements: content.length, totalPages: 1 };
}

const LIGNES: LigneCorrigee[] = [
  { numero: 2, valeurs: ["ETU-0001", "12.00"], valeursFichier: {}, anomalies: [] },
  {
    numero: 3,
    valeurs: ["", "abc"],
    valeursFichier: {},
    anomalies: apercu().anomalies,
  },
  { numero: 4, valeurs: ["ETU-0003", "9.50"], valeursFichier: {}, anomalies: [] },
];

async function jusquAuControle(retour: ApercuImport = apercu()) {
  const user = userEvent.setup();
  analyser.mockResolvedValue(retour);
  render(<AssistantImport annees={ANNEES} typesPermis={["NOTES", "NOTES_RATTRAPAGE"]} />);
  await user.click(screen.getByRole("radio", { name: /Notes de session normale/ }));
  await user.click(screen.getByRole("button", { name: "Continuer" }));
  const fichier = new File(["matricule;note"], "notes-fictives.csv", { type: "text/csv" });
  await user.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, fichier);
  await user.click(screen.getByRole("button", { name: /Analyser le fichier/ }));
  return user;
}

beforeEach(() => {
  analyser.mockReset();
  valider.mockReset();
  lireLignes.mockReset();
  corriger.mockReset();
  lireLignes.mockResolvedValue(page(LIGNES));
});

describe("assistant d'import", () => {
  it("ne propose que les types permis", () => {
    render(<AssistantImport annees={ANNEES} typesPermis={["NOTES"]} />);
    expect(screen.getByRole("radio", { name: /Notes de session normale/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Notes de rattrapage/ })).not.toBeInTheDocument();
  });

  it("renvoie au référentiel quand aucune année n'est ouverte", () => {
    render(<AssistantImport annees={[]} typesPermis={["NOTES"]} />);
    expect(screen.getByText("Aucune année ouverte")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuer" })).toBeDisabled();
  });

  it("compte les lignes à importer sans recompter une ligne en anomalie", async () => {
    // Étant donné un aperçu de 10 lignes, dont la ligne 3 en anomalie
    const user = await jusquAuControle();

    // Alors 9 lignes restent à importer
    expect(analyser).toHaveBeenCalledWith(expect.any(File), "NOTES", 51, false);
    expect(screen.getByRole("button", { name: "Continuer avec 9 notes" })).toBeEnabled();

    // Quand on exclut la ligne 4 et, par saisie, les lignes 3 (déjà en anomalie) et 8 à 9
    await user.click(screen.getByRole("tab", { name: "Lignes du fichier" }));
    await user.click(screen.getByRole("switch"));
    await user.click(
      within(await screen.findByRole("row", { name: /ETU-0003/ })).getByRole("checkbox"),
    );
    await user.type(screen.getByLabelText("Autres lignes à exclure"), "3, 8-9");

    // Alors il en reste 6, et rien n'est encore importé
    expect(screen.getByRole("button", { name: "Continuer avec 6 notes" })).toBeEnabled();
    expect(valider).not.toHaveBeenCalled();
  });

  it("importe à l'étape 4 avec les lignes exclues et la correspondance proposée", async () => {
    const user = await jusquAuControle();
    await user.click(screen.getByRole("tab", { name: "Lignes du fichier" }));
    await user.type(screen.getByLabelText("Autres lignes à exclure"), "5");
    await user.click(screen.getByRole("button", { name: "Continuer avec 8 notes" }));
    valider.mockResolvedValue({
      id: 1001,
      lignesLues: 10,
      importees: 8,
      exclues: 1,
      enAnomalie: 1,
      anomalies: [],
    });

    await user.click(screen.getByRole("button", { name: /Importer 8 notes/ }));

    expect(valider).toHaveBeenCalledWith(1001, { correspondance: {}, lignesExclues: [5] }, false);
    expect(await screen.findByText("Import terminé")).toBeInTheDocument();
  });

  it("corrige une cellule en place : l'API recontrôle la ligne et l'aperçu suit", async () => {
    // Étant donné l'onglet des lignes, ouvert sur les lignes en anomalie
    const user = await jusquAuControle();
    await user.click(screen.getByRole("tab", { name: "Lignes du fichier" }));
    expect(lireLignes).toHaveBeenLastCalledWith(
      1001,
      { page: 0, anomalies: true, correspondance: {} },
      false,
    );

    // Quand le gestionnaire saisit le matricule absent de la ligne 3
    corriger.mockResolvedValue(apercu({ anomalies: [apercu().anomalies[1]], nbCorrections: 1 }));
    lireLignes.mockResolvedValue(
      page([
        {
          numero: 3,
          valeurs: ["ETU-0002", "abc"],
          valeursFichier: { "0": "" },
          anomalies: [apercu().anomalies[1]],
        },
      ]),
    );
    await user.click(await screen.findByRole("button", { name: "Corriger matricule, ligne 3" }));
    await user.type(screen.getByLabelText("matricule, ligne 3"), "ETU-0002{Enter}");

    // Alors la cellule part à l'API, une seule fois, et l'aperçu recontrôlé est affiché
    expect(corriger).toHaveBeenCalledTimes(1);
    expect(corriger).toHaveBeenCalledWith(
      1001,
      [{ ligne: 3, colonne: 0, valeur: "ETU-0002" }],
      {},
      false,
    );
    expect(await screen.findByRole("tab", { name: "Lignes (1 correction)" })).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Corriger matricule, ligne 3" }),
    ).toHaveAttribute("title", "Dans le fichier : ∅");
  });

  it("signale un fichier déjà importé", async () => {
    await jusquAuControle(apercu({ dejaImporte: true }));
    expect(screen.getByText("Ce fichier a déjà été importé")).toBeInTheDocument();
  });

  it("propose de téléverser à nouveau un aperçu expiré, sans perdre le type ni l'année", async () => {
    const user = await jusquAuControle();
    await user.click(screen.getByRole("button", { name: "Continuer avec 9 notes" }));
    valider.mockRejectedValue(new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE" }));

    await user.click(screen.getByRole("button", { name: /Importer 9 notes/ }));
    await user.click(
      await screen.findByRole("button", { name: "Téléverser à nouveau le fichier" }),
    );

    expect(screen.getByText(/Déposez le fichier : notes de session normale/)).toBeInTheDocument();
    expect(screen.getByText(/Année 2026-2027/)).toBeInTheDocument();
  });
});
