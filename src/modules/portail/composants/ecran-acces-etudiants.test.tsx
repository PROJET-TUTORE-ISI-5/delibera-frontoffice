import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AccesEtudiant } from "../types";
import { EcranAccesEtudiants } from "./ecran-acces-etudiants";

const refresh = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace }),
  usePathname: () => "/acces-etudiants",
}));
const emettreCodeEtudiant = vi.fn();
const emettreCodesNiveau = vi.fn();
vi.mock("../actions", () => ({
  emettreCodeEtudiant: (...a: unknown[]) => emettreCodeEtudiant(...a),
  emettreCodesNiveau: (...a: unknown[]) => emettreCodesNiveau(...a),
}));

const ACCES: AccesEtudiant[] = [
  {
    etudiantId: 1,
    matricule: "FX25-0101",
    nom: "Abena",
    prenom: "Alice",
    statut: "ACTIF",
    codeExpireLe: null,
    derniereConnexion: "2026-12-20T08:30:00Z",
  },
  {
    etudiantId: 2,
    matricule: "FX25-0102",
    nom: "Bella",
    prenom: "Bruno",
    statut: "SANS_ACCES",
    codeExpireLe: null,
    derniereConnexion: null,
  },
];

const ecran = (acces: AccesEtudiant[] | null = ACCES) =>
  render(
    <EcranAccesEtudiants
      annees={[{ id: 1, code: "2026-2027" }]}
      niveaux={[{ id: 2, code: "ING1", libelle: "Ingénieur 1" }]}
      anneeId={1}
      niveauId={2}
      acces={acces}
      fuseau="Africa/Douala"
    />,
  );

beforeEach(() => vi.clearAllMocks());

describe("EcranAccesEtudiants", () => {
  it("montre l'accès de chaque inscrit", () => {
    ecran();
    expect(
      screen.getByText("1 accès actif(s) · 0 code(s) en attente · 1 sans accès"),
    ).toBeInTheDocument();
    const alice = screen.getByRole("row", { name: /FX25-0101/ });
    expect(within(alice).getByText("Actif")).toBeInTheDocument();
    expect(within(alice).getByText(/Dernière connexion le/)).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /FX25-0102/ })).getByText("Sans accès"),
    ).toBeInTheDocument();
  });

  it("donne le code d'un étudiant une seule fois", async () => {
    emettreCodeEtudiant.mockResolvedValue({
      ok: true,
      valeur: {
        etudiantId: 2,
        matricule: "FX25-0102",
        nom: "Bella",
        prenom: "Bruno",
        codeEcole: "ECO",
        code: "ABCD-EFGH",
        expireLe: "2027-01-28T10:00:00Z",
      },
    });
    ecran();
    const bruno = screen.getByRole("row", { name: /FX25-0102/ });
    await userEvent.click(within(bruno).getByRole("button", { name: "Nouveau code" }));
    expect(emettreCodeEtudiant).toHaveBeenCalledWith(2);
    const dialogue = await screen.findByRole("dialog", {
      name: "Code d’activation de Bruno Bella",
    });
    expect(within(dialogue).getByText("ABCD-EFGH")).toBeInTheDocument();
    expect(within(dialogue).getByText("ECO")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("affiche le refus de la feuille des codes", async () => {
    emettreCodesNiveau.mockResolvedValue({ ok: false, message: "Tous ont déjà un accès." });
    ecran();
    await userEvent.click(screen.getByRole("button", { name: "Codes manquants (PDF)" }));
    expect(emettreCodesNiveau).toHaveBeenCalledWith(1, 2, false);
    expect(await screen.findByText("Tous ont déjà un accès.")).toBeInTheDocument();
  });

  it("signale un niveau sans inscrit", () => {
    ecran(null);
    expect(screen.getByText("Aucun inscrit")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Codes manquants (PDF)" })).toBeNull();
  });
});
