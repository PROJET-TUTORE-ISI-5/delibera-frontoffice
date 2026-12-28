import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ReponseInvitation } from "./reponse-invitation";

const repondreInvitation = vi.fn();
vi.mock("../invitation", () => ({
  repondreInvitation: (...a: unknown[]) => repondreInvitation(...a),
}));

const CONTEXTE = {
  prenom: "Awa",
  nom: "Exemple",
  email: "awa.exemple@ecole-fictive.cm",
  nomEcole: "École fictive M",
  sigleEcole: "EFM",
  expireLe: "2030-01-08T00:00:00Z",
};

describe("ReponseInvitation", () => {
  it("présente l'école qui invite et le compte concerné", () => {
    render(<ReponseInvitation jeton="jeton-fictif" contexte={CONTEXTE} />);
    expect(screen.getByText(/École fictive M \(EFM\) vous invite/)).toBeInTheDocument();
    expect(screen.getByText(/awa\.exemple@ecole-fictive\.cm/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accepter l’invitation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refuser" })).toBeInTheDocument();
  });

  it("confirme l'acceptation", async () => {
    // Quand la personne accepte
    repondreInvitation.mockResolvedValue({ issue: "acceptee" });
    render(<ReponseInvitation jeton="jeton-fictif" contexte={CONTEXTE} />);
    await userEvent.click(screen.getByRole("button", { name: "Accepter l’invitation" }));
    // Alors l'école lui est ouverte
    expect(await screen.findByText("Invitation acceptée")).toBeInTheDocument();
    const donnees = repondreInvitation.mock.calls[0][1] as FormData;
    expect(donnees.get("jeton")).toBe("jeton-fictif");
    expect(donnees.get("reponse")).toBe("acceptation");
  });

  it("montre l'écran du lien invalide quand l'invitation n'existe plus", async () => {
    repondreInvitation.mockResolvedValue({ invalide: true });
    render(<ReponseInvitation jeton="jeton-fictif" contexte={CONTEXTE} />);
    await userEvent.click(screen.getByRole("button", { name: "Refuser" }));
    expect(await screen.findByText("Lien d’invitation invalide")).toBeInTheDocument();
  });
});
