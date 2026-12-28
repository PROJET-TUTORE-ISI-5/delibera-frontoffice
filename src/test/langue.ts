import { createTranslator } from "next-intl";

import { traduireMessage, type TraducteurLibre } from "@/i18n/cles";
import type { Langue } from "@/i18n/langues";
import { creerFormatage } from "@/lib/format";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

/**
 * Traducteur et mise en forme pour tester les fonctions pures de libellés (décision 0019) : en
 * français par défaut, comme l'interface de référence.
 */
export function traducteur(langue: Langue = "fr"): TraducteurLibre {
  return createTranslator({
    locale: langue,
    messages: langue === "fr" ? fr : en,
  }) as unknown as TraducteurLibre;
}

/** Traduit une clé portée par une table ou une fonction pure (comme `useTexte`). */
export function texte(cle: string, langue: Langue = "fr"): string {
  return traduireMessage(traducteur(langue), cle);
}

export function formatage(langue: Langue = "fr") {
  return creerFormatage(langue);
}
