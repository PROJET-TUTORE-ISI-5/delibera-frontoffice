import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RoleResponse } from "../types";
import { DialogueCopie, valeursCopie } from "./dialogue-copie";

const dupliquerRole = vi.fn();
vi.mock("../actions", () => ({
  dupliquerRole: (...args: unknown[]) => dupliquerRole(...args),
}));

const AUDITEUR: RoleResponse = {
  id: 4,
  code: "AUDITEUR",
  libelle: "Auditeur",
  predefini: true,
  permissions: ["DOSSIER_CONSULTER", "STATS_CONSULTER", "AUDIT_CONSULTER"],
};

beforeEach(() => dupliquerRole.mockReset());

describe("valeursCopie", () => {
  it("propose un code et un libellé dérivés de l'original, aux longueurs de l'API", () => {
    expect(valeursCopie(AUDITEUR, "Copie de Auditeur")).toEqual({
      code: "AUDITEUR_COPIE",
      libelle: "Copie de Auditeur",
    });
    expect(valeursCopie({ code: "X".repeat(40), libelle: "L" }, "Copie de L").code).toHaveLength(
      40,
    );
    expect(valeursCopie(AUDITEUR, "C".repeat(120)).libelle).toHaveLength(100);
  });
});

describe("DialogueCopie", () => {
  it("envoie le code et le libellé de la copie, puis ouvre la copie", async () => {
    // Étant donné la copie d'un rôle prédéfini, que l'API accepte
    dupliquerRole.mockResolvedValue({ ok: true, id: 120 });
    const onCopie = vi.fn();
    render(<DialogueCopie role={AUDITEUR} onFermer={() => {}} onCopie={onCopie} />);
    // Quand on change le code (saisi en minuscules) et qu'on valide
    const code = screen.getByLabelText(/Code/);
    await userEvent.clear(code);
    await userEvent.type(code, "auditeur_externe");
    await userEvent.click(screen.getByRole("button", { name: "Créer la copie" }));
    // Alors l'API reçoit le code en majuscules et le libellé proposé ; la copie s'ouvre
    expect(dupliquerRole).toHaveBeenCalledWith(4, {
      code: "AUDITEUR_EXTERNE",
      libelle: "Copie de Auditeur",
    });
    expect(onCopie).toHaveBeenCalledWith(120);
  });

  it("affiche sous le code le refus « code déjà utilisé »", async () => {
    // Étant donné une API qui refuse le code
    const message = "Le code AUDITEUR_COPIE est déjà utilisé par un autre rôle.";
    dupliquerRole.mockResolvedValue({ ok: false, message, erreurs: { code: message } });
    const onCopie = vi.fn();
    render(<DialogueCopie role={AUDITEUR} onFermer={() => {}} onCopie={onCopie} />);
    // Quand on valide les valeurs proposées
    await userEvent.click(screen.getByRole("button", { name: "Créer la copie" }));
    // Alors le refus s'affiche (en tête et sous le champ) et la boîte reste ouverte
    expect(await screen.findAllByText(message)).toHaveLength(2);
    expect(onCopie).not.toHaveBeenCalled();
  });
});
