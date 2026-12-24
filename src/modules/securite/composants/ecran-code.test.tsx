import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EcranCode } from "./ecran-code";

// input-otp mesure son champ et cherche les gestionnaires de mots de passe à l'écran.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
document.elementFromPoint = () => null;

vi.mock("../actions", () => ({
  verifierCode: vi.fn(async () => ({})),
  renvoyerCode: vi.fn(async () => ({ succes: true, message: "Un nouveau code vient de partir." })),
  changerDeCompte: vi.fn(),
}));

const TITULAIRE = { prenom: "Awa", nom: "Exemple", email: "awa.exemple@ecole-fictive.cm" };

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

describe("EcranCode", () => {
  it("demande le code de l'application, sans renvoi", () => {
    render(<EcranCode suite="/" titulaire={TITULAIRE} />);
    expect(screen.getByText(/Ouvrez votre application d’authentification/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Renvoyer le code/ })).not.toBeInTheDocument();
  });

  it("par e-mail, rappelle l'adresse et n'autorise le renvoi qu'après 45 s", async () => {
    render(<EcranCode suite="/" titulaire={TITULAIRE} parEmail />);

    expect(screen.getByText(/Saisissez le code à 6 chiffres envoyé à/)).toHaveTextContent(
      "awa.exemple@ecole-fictive.cm. Il est valable 5 minutes.",
    );
    expect(screen.getByRole("button", { name: "Renvoyer le code (45 s)" })).toBeDisabled();
    expect(
      screen.queryByRole("link", { name: "Je n’ai plus accès à mon application" }),
    ).not.toBeInTheDocument();

    for (let i = 0; i < 45; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    expect(screen.getByRole("button", { name: "Renvoyer le code" })).toBeEnabled();
  });
});
