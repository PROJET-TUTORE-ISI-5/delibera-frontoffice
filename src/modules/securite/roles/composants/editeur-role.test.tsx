import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { PermissionResponse, RoleResponse } from "../types";
import { EditeurRole } from "./editeur-role";

// Radix mesure certains contrôles (case à cocher) : jsdom n'a pas ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const PERMISSIONS: PermissionResponse[] = [
  { code: "REGLE_GERER", libelle: "Gérer les règles de passage", groupe: "Référentiel et règles" },
  { code: "PARAM_GERER", libelle: "Gérer les paramètres", groupe: "Référentiel et règles" },
  { code: "STATS_CONSULTER", libelle: "Consulter les statistiques", groupe: "Suivi" },
];

function role(partiel: Partial<RoleResponse>): RoleResponse {
  return {
    id: 4,
    code: "RESPONSABLE_CYCLE",
    libelle: "Responsable de cycle",
    predefini: false,
    nombreComptes: 3,
    permissions: ["REGLE_GERER"],
    ...partiel,
  };
}

function afficher(r?: RoleResponse) {
  const rappels = {
    onEnregistrer: vi.fn(),
    onAnnuler: vi.fn(),
    onDupliquer: vi.fn(),
    onSupprimer: vi.fn(),
  };
  render(
    <EditeurRole
      role={r}
      permissions={PERMISSIONS}
      fuseau="Africa/Douala"
      enCours={false}
      {...rappels}
    />,
  );
  return rappels;
}

describe("EditeurRole", () => {
  it("affiche un rôle prédéfini en lecture seule, avec « Dupliquer »", async () => {
    // Étant donné un rôle prédéfini
    const { onDupliquer } = afficher(role({ predefini: true, libelle: "Auditeur" }));
    // Alors ni le libellé ni les permissions ne se modifient, et rien ne s'enregistre
    expect(screen.getByLabelText(/Libellé du rôle/)).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Gérer les règles de passage/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Enregistrer le rôle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Supprimer/ })).not.toBeInTheDocument();
    // Quand on le duplique
    await userEvent.click(screen.getByRole("button", { name: /Dupliquer/ }));
    expect(onDupliquer).toHaveBeenCalled();
  });

  it("exige un libellé avant d'enregistrer un nouveau rôle", async () => {
    // Étant donné un nouveau rôle sans libellé
    const { onEnregistrer } = afficher();
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le rôle" }));
    // Alors le champ le signale et rien n'est envoyé
    expect(screen.getByText("Saisissez le libellé du rôle.")).toBeInTheDocument();
    expect(onEnregistrer).not.toHaveBeenCalled();
  });

  it("coche tout un groupe et enregistre les permissions accordées", async () => {
    // Étant donné un rôle personnalisé qui accorde une permission sur 3
    const { onEnregistrer } = afficher(role({}));
    expect(screen.getByText(/1 permission sur 3 accordée\./)).toBeInTheDocument();
    // Quand on coche le groupe « Référentiel et règles », puis on enregistre
    await userEvent.click(screen.getByRole("checkbox", { name: "Référentiel et règles" }));
    expect(screen.getByText(/2 permissions sur 3 accordées\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le rôle" }));
    // Alors les deux permissions du groupe partent, pas celle de « Suivi »
    expect(onEnregistrer).toHaveBeenCalledWith({
      libelle: "Responsable de cycle",
      permissions: expect.arrayContaining(["REGLE_GERER", "PARAM_GERER"]),
    });
    expect(onEnregistrer.mock.calls[0][0].permissions).toHaveLength(2);
  });

  it("affiche l'erreur de libellé renvoyée par l'API", () => {
    render(
      <EditeurRole
        role={role({})}
        permissions={PERMISSIONS}
        fuseau="Africa/Douala"
        enCours={false}
        erreurs={{ libelle: "Un rôle de l’école porte déjà ce libellé." }}
        onEnregistrer={vi.fn()}
        onAnnuler={vi.fn()}
        onDupliquer={vi.fn()}
        onSupprimer={vi.fn()}
      />,
    );
    expect(screen.getByText("Un rôle de l’école porte déjà ce libellé.")).toBeInTheDocument();
  });
});
