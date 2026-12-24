import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { fabriquerMoi } from "@/test/fixtures/moi";

import { EcranMonCompte } from "./ecran-mon-compte";

vi.mock("../actions", () => ({
  changerMonMotDePasse: vi.fn(),
  demarrerChangementApplication: vi.fn(),
  confirmerChangementApplication: vi.fn(),
  fermerUneSession: vi.fn(),
  fermerLesAutresSessions: vi.fn(),
}));

const MAINTENANT = "2026-12-08T10:00:00Z";

describe("EcranMonCompte", () => {
  it("montre les informations, le mot de passe et « Changer d’application » quand une application est enregistrée", () => {
    // Étant donné un compte d'école avec une application d'authentification
    const moi = fabriquerMoi({
      creeLe: "2025-09-02T08:00:00Z",
      motDePasseModifieLe: "2026-03-12T10:15:00Z",
      doubleAuthentification: { exigee: true, enregistreeLe: "2026-07-16T10:20:00Z" },
      affectations: [
        {
          role: "Gestionnaire académique",
          typePerimetre: "ECOLE",
          debut: "2025-09-01",
        },
      ],
    });
    render(<EcranMonCompte moi={moi} sessions={[]} maintenant={MAINTENANT} />);
    // Alors les lignes de la maquette s'affichent, avec les deux actions
    expect(screen.getByText("École fictive (EF)")).toBeInTheDocument();
    expect(screen.getByText("02/09/2025")).toBeInTheDocument();
    expect(screen.getByText("12/03/2026")).toBeInTheDocument();
    expect(screen.getByText("Le 16/07/2026")).toBeInTheDocument();
    expect(screen.getByText("Depuis le 01/09/2025")).toBeInTheDocument();
    expect(screen.getByText("Aucun en cours")).toBeInTheDocument();
    expect(
      screen.getByText("Son code à 6 chiffres vous est demandé à chaque connexion."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Changer le mot de passe" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Changer d’application" })).toBeInTheDocument();
  });

  it("ne propose pas de changer d'application quand aucune n'est enregistrée", () => {
    // Étant donné un compte dont l'école exige la double authentification, sans application
    const moi = fabriquerMoi({ doubleAuthentification: { exigee: true } });
    render(<EcranMonCompte moi={moi} sessions={[]} maintenant={MAINTENANT} />);
    // Alors seul l'état s'affiche, sans action
    expect(screen.getByText("Aucune application enregistrée")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Changer d’application" })).toBeNull();
  });

  it("présente l'administrateur de la plateforme, sans école ni code exigé", () => {
    const moi = fabriquerMoi({
      ecole: undefined,
      affectations: [],
      doubleAuthentification: { exigee: false },
    });
    render(<EcranMonCompte moi={moi} sessions={[]} maintenant={MAINTENANT} />);
    expect(screen.getByText("Aucune : administrateur de la plateforme")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Sans application, un code à 6 chiffres vous est envoyé par e-mail à chaque connexion.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Activer une application" })).toBeInTheDocument();
    expect(screen.getByText("Aucun rôle attribué")).toBeInTheDocument();
  });
});
