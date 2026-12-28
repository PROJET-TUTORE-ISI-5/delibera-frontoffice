import type { TraducteurLibre } from "@/i18n/cles";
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

/** Titre d'une notification d'après son type ; type inconnu : le titre donné par l'API. */
export function titreNotification(
  t: TraducteurLibre,
  n: Pick<NotificationVue, "type" | "titre">,
): string {
  const cle = `notifications.types.${n.type}` as never;
  return t.has(cle) ? t(cle) : n.titre;
}

/**
 * Date relative courte : « à l'instant », « il y a 5 min », « il y a 3 h », « hier », puis la date
 * (« 20/12/2026 »), dans la langue de l'interface. `creeLe` est une date locale ISO sans fuseau.
 */
export function dateRelative(
  t: TraducteurLibre,
  langue: string,
  creeLe: string,
  maintenant: Date = new Date(),
): string {
  const date = new Date(creeLe);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.floor((maintenant.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return t("notifications.instant" as never);
  if (minutes < 60) return t("notifications.minutes" as never, { n: minutes } as never);
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return t("notifications.heures" as never, { n: heures } as never);
  if (heures < 48) return t("notifications.hier" as never);
  return date.toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR");
}
