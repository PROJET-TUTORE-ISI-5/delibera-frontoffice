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
  {
    code: "PARAM_GERER",
    libelle: "Gérer les paramètres de délibération et de l'école",
    module: "M4",
  },
  { code: "REGLE_GERER", libelle: "Gérer les règles de passage", module: "M4" },
  { code: "STATS_CONSULTER", libelle: "Consulter les statistiques", module: "M8" },
];

function role(partiel: Partial<RoleResponse>): RoleResponse {
  return {
    id: 52,
    code: "RESPONSABLE_CYCLE",
    libelle: "Responsable de cycle",
    predefini: false,
    permissions: ["REGLE_GERER"],
    ...partiel,
  };
}

function afficher(r?: RoleResponse, erreurs?: Record<string, string>) {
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
      enCours={false}
      erreurs={erreurs}
      {...rappels}
    />,
  );
  return rappels;
}

describe("EditeurRole", () => {
  it("affiche un rôle prédéfini en lecture seule, avec « Dupliquer »", async () => {
    // Étant donné un rôle prédéfini
    const { onDupliquer } = afficher(
      role({ predefini: true, code: "AUDITEUR", libelle: "Auditeur" }),
    );
    // Alors son code est rappelé, et ni le libellé ni les permissions ne se modifient
    expect(
      screen.getByText("Code AUDITEUR · livré avec la plateforme, non modifiable"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Libellé du rôle/)).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Gérer les règles de passage/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Enregistrer le rôle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Supprimer/ })).not.toBeInTheDocument();
    // Quand on le duplique
    await userEvent.click(screen.getByRole("button", { name: /Dupliquer/ }));
    expect(onDupliquer).toHaveBeenCalled();
  });

  it("exige un code et un libellé avant d'enregistrer un nouveau rôle", async () => {
    // Étant donné un nouveau rôle vide
    const { onEnregistrer } = afficher();
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le rôle" }));
    // Alors les deux champs le signalent et rien n'est envoyé
    expect(screen.getByText("Saisissez le code du rôle.")).toBeInTheDocument();
    expect(screen.getByText("Saisissez le libellé du rôle.")).toBeInTheDocument();
    expect(onEnregistrer).not.toHaveBeenCalled();
  });

  it("envoie le code en majuscules à la création", async () => {
    // Étant donné un nouveau rôle saisi en minuscules
    const { onEnregistrer } = afficher();
    await userEvent.type(screen.getByLabelText(/Code du rôle/), "resp_scol");
    await userEvent.type(screen.getByLabelText(/Libellé du rôle/), "Responsable de la scolarité");
    await userEvent.click(screen.getByRole("checkbox", { name: /Consulter les statistiques/ }));
    // Quand on enregistre
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le rôle" }));
    // Alors le code part tel que l'API le gardera
    expect(onEnregistrer).toHaveBeenCalledWith({
      code: "RESP_SCOL",
      libelle: "Responsable de la scolarité",
      permissions: ["STATS_CONSULTER"],
    });
  });

  it("coche tout un module et enregistre les permissions accordées, sans code", async () => {
    // Étant donné un rôle personnalisé qui accorde une permission sur 3
    const { onEnregistrer } = afficher(role({}));
    expect(screen.queryByLabelText(/Code du rôle/)).not.toBeInTheDocument();
    expect(screen.getByText(/1 permission sur 3 accordée\./)).toBeInTheDocument();
    // Quand on coche le module « Règles et paramètres », puis on enregistre
    await userEvent.click(screen.getByRole("checkbox", { name: "Règles et paramètres" }));
    expect(screen.getByText(/2 permissions sur 3 accordées\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le rôle" }));
    // Alors les deux permissions du module partent, pas celle des statistiques, et pas de code
    const envoye = onEnregistrer.mock.calls[0][0];
    expect(envoye).toEqual({
      libelle: "Responsable de cycle",
      permissions: expect.arrayContaining(["REGLE_GERER", "PARAM_GERER"]),
    });
    expect(envoye.permissions).toHaveLength(2);
    expect(envoye).not.toHaveProperty("code");
  });

  it("affiche sous le code le refus renvoyé par l'API", () => {
    afficher(undefined, { code: "Le code AUDITEUR est déjà utilisé par un autre rôle." });
    expect(
      screen.getByText("Le code AUDITEUR est déjà utilisé par un autre rôle."),
    ).toBeInTheDocument();
  });
});
