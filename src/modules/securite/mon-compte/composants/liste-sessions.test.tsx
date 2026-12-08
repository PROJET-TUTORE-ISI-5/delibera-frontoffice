import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionReponse } from "../types";
import { ListeSessions } from "./liste-sessions";

const fermerUneSession = vi.fn();
const fermerLesAutresSessions = vi.fn();
vi.mock("../actions", () => ({
  fermerUneSession: (...args: unknown[]) => fermerUneSession(...args),
  fermerLesAutresSessions: () => fermerLesAutresSessions(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast }));

const MAINTENANT = "2026-12-08T10:00:00Z";

const COURANTE: SessionReponse = {
  id: 47,
  appareil:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  adresseIp: "192.0.2.10",
  ouverteLe: "2026-12-08T07:05:00Z",
  derniereActivite: "2026-12-08T09:59:00Z",
  courante: true,
};
const AUTRE: SessionReponse = {
  id: 48,
  appareil:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  adresseIp: "192.0.2.24",
  ouverteLe: "2026-12-07T16:40:00Z",
  derniereActivite: "2026-12-07T16:58:00Z",
  courante: false,
};

beforeEach(() => {
  fermerUneSession.mockReset();
  fermerLesAutresSessions.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
});

describe("ListeSessions", () => {
  it("marque la session de ce navigateur et ne propose de fermer que les autres", () => {
    // Étant donné la session courante et une autre
    render(
      <ListeSessions sessions={[COURANTE, AUTRE]} maintenant={MAINTENANT} fuseau="Africa/Douala" />,
    );
    // Alors l'appareil et la ligne d'aide s'affichent, et seule l'autre session se ferme
    expect(screen.getByText("Chrome · Windows")).toBeInTheDocument();
    expect(screen.getByText("Cet appareil · depuis aujourd’hui, 08:05")).toBeInTheDocument();
    expect(screen.getByText("Session actuelle")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Fermer la session/ })).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Fermer la session Safari · iPhone" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fermer les autres sessions" })).toBeInTheDocument();
  });

  it("ne propose pas « Fermer les autres sessions » quand il n'y a que la session courante", () => {
    render(<ListeSessions sessions={[COURANTE]} maintenant={MAINTENANT} />);
    expect(screen.queryByRole("button", { name: /Fermer/ })).not.toBeInTheDocument();
  });

  it("ferme une autre session et le confirme par une notification", async () => {
    // Étant donné une API qui accepte la fermeture
    fermerUneSession.mockResolvedValue({ ok: true, message: "La session a été fermée." });
    render(<ListeSessions sessions={[COURANTE, AUTRE]} maintenant={MAINTENANT} />);
    // Quand on ferme la session de l'iPhone
    await userEvent.click(
      screen.getByRole("button", { name: "Fermer la session Safari · iPhone" }),
    );
    // Alors c'est bien elle qui est fermée, et une notification le confirme
    expect(fermerUneSession).toHaveBeenCalledWith(48);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("La session a été fermée."));
  });

  it("signale un refus de l'API", async () => {
    fermerLesAutresSessions.mockResolvedValue({
      ok: false,
      message: "Le serveur de la plateforme est injoignable. Réessayez dans un instant.",
    });
    render(<ListeSessions sessions={[COURANTE, AUTRE]} maintenant={MAINTENANT} />);
    await userEvent.click(screen.getByRole("button", { name: "Fermer les autres sessions" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Le serveur de la plateforme est injoignable. Réessayez dans un instant.",
      ),
    );
  });
});
