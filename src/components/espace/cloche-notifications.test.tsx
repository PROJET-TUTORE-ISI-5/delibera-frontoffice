import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NotificationVue } from "@/modules/notifications/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const actions = vi.hoisted(() => ({
  compterNonLues: vi.fn(),
  chargerCloche: vi.fn(),
  marquerLue: vi.fn(),
  marquerToutesLues: vi.fn(),
}));
vi.mock("@/modules/notifications/actions", () => actions);
vi.mock("@/modules/push/actions", () => ({
  lireClePushWeb: vi.fn(),
  inscrirePushWeb: vi.fn(),
  retirerPushWeb: vi.fn(),
}));
const toasts = vi.hoisted(() => ({ info: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast: toasts }));

import { ClocheNotifications } from "./cloche-notifications";

const NON_LUE: NotificationVue = {
  id: 2,
  type: "SEANCE_OUVERTE",
  titre: "Séance ouverte",
  message: "La séance du jury de ING1 2027-2028 est ouverte.",
  deliberationId: 12,
  lue: false,
  creeLe: "2027-12-15T09:00:00",
};
const LUE: NotificationVue = {
  ...NON_LUE,
  id: 1,
  type: "JURY_DESIGNATION",
  titre: "Désignation dans un jury",
  lue: true,
};

describe("ClocheNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.compterNonLues.mockResolvedValue({ ok: true, valeur: 1 });
    actions.chargerCloche.mockResolvedValue({
      ok: true,
      valeur: { notifications: [NON_LUE, LUE], nonLues: 1 },
    });
    actions.marquerLue.mockResolvedValue({ ok: true, valeur: null });
    actions.marquerToutesLues.mockResolvedValue({ ok: true, valeur: 1 });
  });

  it("montre la pastille et le nombre de non lues dans l'intitulé", async () => {
    // Étant donné une notification non lue
    const { container } = render(<ClocheNotifications />);
    // Alors le bouton l'annonce et la pastille apparaît
    expect(
      await screen.findByRole("button", { name: "Notifications, 1 non lue" }),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-slot="badge-non-lu"]')).toBeInTheDocument();
  });

  it("garde la cloche sans pastille si le nombre ne se charge pas", async () => {
    // Étant donné une API indisponible
    actions.compterNonLues.mockResolvedValue({ ok: false, message: "Erreur" });
    const { container } = render(<ClocheNotifications />);
    // Alors la cloche reste utilisable, sans pastille
    await waitFor(() => expect(actions.compterNonLues).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(container.querySelector('[data-slot="badge-non-lu"]')).not.toBeInTheDocument();
  });

  it("ouvre le panneau, marque la notification lue et ouvre la délibération au clic", async () => {
    const user = userEvent.setup();
    render(<ClocheNotifications />);
    // Quand on ouvre la cloche
    await user.click(await screen.findByRole("button", { name: "Notifications, 1 non lue" }));
    // Alors les notifications s'affichent, la non lue signalée
    const notification = await screen.findByRole("button", { name: /Séance ouverte.*\(non lue\)/ });
    expect(screen.getByText("Désignation dans un jury")).toBeInTheDocument();
    // Quand on clique sur la non lue
    await user.click(notification);
    // Alors elle est marquée lue et la délibération s'ouvre
    expect(actions.marquerLue).toHaveBeenCalledWith(2);
    expect(push).toHaveBeenCalledWith("/deliberations/12");
  });

  it("marque tout comme lu", async () => {
    const user = userEvent.setup();
    const { container } = render(<ClocheNotifications />);
    await user.click(await screen.findByRole("button", { name: "Notifications, 1 non lue" }));
    // Quand on demande de tout marquer comme lu
    await user.click(await screen.findByRole("button", { name: "Tout marquer comme lu" }));
    // Alors la pastille disparaît
    expect(actions.marquerToutesLues).toHaveBeenCalled();
    await waitFor(() =>
      expect(container.querySelector('[data-slot="badge-non-lu"]')).not.toBeInTheDocument(),
    );
  });

  it("affiche un état vide sans notification", async () => {
    actions.compterNonLues.mockResolvedValue({ ok: true, valeur: 0 });
    actions.chargerCloche.mockResolvedValue({
      ok: true,
      valeur: { notifications: [], nonLues: 0 },
    });
    const user = userEvent.setup();
    render(<ClocheNotifications />);
    await user.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Aucune notification")).toBeInTheDocument();
  });

  it("se met à jour aussitôt quand le navigateur reçoit un push", async () => {
    // Étant donné le service worker des notifications du navigateur
    const travailleur = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", { value: travailleur, configurable: true });
    render(<ClocheNotifications />);
    await screen.findByRole("button", { name: "Notifications, 1 non lue" });

    // Quand il relaie une nouvelle notification
    actions.compterNonLues.mockResolvedValue({ ok: true, valeur: 2 });
    travailleur.dispatchEvent(
      new MessageEvent("message", {
        data: {
          type: "delibera-notification",
          titre: "Séance ouverte",
          corps: "La séance est ouverte.",
          donnees: { deliberationId: 12 },
        },
      }),
    );

    // Alors la pastille suit et un toast l'annonce, avec un lien vers la délibération
    expect(
      await screen.findByRole("button", { name: "Notifications, 2 non lues" }),
    ).toBeInTheDocument();
    expect(toasts.info).toHaveBeenCalledWith(
      "Séance ouverte",
      expect.objectContaining({ description: "La séance est ouverte." }),
    );
    toasts.info.mock.calls[0][1].action.onClick();
    expect(push).toHaveBeenCalledWith("/deliberations/12");
    Reflect.deleteProperty(navigator, "serviceWorker");
  });
});
