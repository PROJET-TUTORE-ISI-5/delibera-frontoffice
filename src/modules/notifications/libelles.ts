import { ROUTES } from "@/lib/routes";

import type { NotificationVue } from "./types";

/** Page ouverte au clic : le suivi de la délibération concernée, ou rien. */
export function lienNotification(n: Pick<NotificationVue, "deliberationId">): string | null {
  return n.deliberationId ? `${ROUTES.deliberations}/${n.deliberationId}` : null;
}

/** Texte de la pastille : « 9+ » au-delà de 9. */
export function libellePastille(nonLues: number): string {
  return nonLues > 9 ? "9+" : String(nonLues);
}

/**
 * Date relative courte, en français : « à l'instant », « il y a 5 min », « il y a 3 h »,
 * « hier », puis la date (« 20/12/2026 »). `creeLe` est une date locale ISO sans fuseau.
 */
export function dateRelative(creeLe: string, maintenant: Date = new Date()): string {
  const date = new Date(creeLe);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.floor((maintenant.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  if (heures < 48) return "hier";
  return date.toLocaleDateString("fr-FR");
}
