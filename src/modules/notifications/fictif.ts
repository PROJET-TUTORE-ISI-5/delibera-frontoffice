import "server-only";

import type { EtatCloche, NotificationVue } from "./types";

/**
 * Notifications de DELIBERA_SESSION_FICTIVE (développement seulement), inventées. Les lectures
 * vivent en mémoire jusqu'au redémarrage du serveur de développement.
 */
const NOTIFICATIONS: NotificationVue[] = [
  {
    id: 3,
    type: "REOUVERTURE_DEMANDEE",
    titre: "Réouverture à autoriser",
    message:
      "La réouverture de ING1 2026-2027 est demandée pour la réclamation REC-2026-2027-0001.",
    deliberationId: 1,
    lue: false,
    creeLe: "2026-12-24T16:30:00",
  },
  {
    id: 2,
    type: "SEANCE_OUVERTE",
    titre: "Séance ouverte",
    message: "La séance du jury de ING1 2026-2027 est ouverte.",
    deliberationId: 1,
    lue: false,
    creeLe: "2026-12-24T09:15:00",
  },
  {
    id: 1,
    type: "JURY_DESIGNATION",
    titre: "Désignation dans un jury",
    message: "Vous présidez le jury de ING1 2026-2027.",
    deliberationId: 1,
    lue: true,
    creeLe: "2026-12-20T11:00:00",
  },
];

export function etatClocheFictif(): EtatCloche {
  return {
    notifications: structuredClone(NOTIFICATIONS),
    nonLues: NOTIFICATIONS.filter((n) => !n.lue).length,
  };
}

export function nonLuesFictives(): number {
  return NOTIFICATIONS.filter((n) => !n.lue).length;
}

export function marquerLueFictive(id: number): boolean {
  const notification = NOTIFICATIONS.find((n) => n.id === id);
  if (!notification) return false;
  notification.lue = true;
  return true;
}

export function marquerToutesLuesFictives(): number {
  const nonLues = NOTIFICATIONS.filter((n) => !n.lue);
  for (const n of nonLues) n.lue = true;
  return nonLues.length;
}
