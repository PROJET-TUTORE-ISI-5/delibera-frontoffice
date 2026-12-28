import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { traduireMessage, type TraducteurLibre } from "./cles";

/** Traduit une clé du catalogue (éventuellement avec variables, `cleMessage`) ; un autre texte passe tel quel. */
export type Texte = (cle: string) => string;

/**
 * Traducteur des clés portées par les tables et fonctions pures (`libelle: "deliberation.statuts.X"`),
 * pour un composant client ou serveur synchrone (décision 0019). Server Component asynchrone :
 * `lireTexte` (serveur.ts).
 */
export function useTexte(): Texte {
  const t = useTranslations() as unknown as TraducteurLibre;
  return useMemo(() => (cle: string) => traduireMessage(t, cle), [t]);
}

/** Le traducteur racine, typé pour les fonctions pures qui reçoivent `t: TraducteurLibre`. */
export function useTraducteurLibre(): TraducteurLibre {
  return useTranslations() as unknown as TraducteurLibre;
}

/** Traduit chaque texte d'une entrée de table (`{ titre: "module.cle", … }`) en gardant sa forme. */
export function traduireEntree<T extends Record<string, string>>(texte: Texte, entree: T): T {
  return Object.fromEntries(Object.entries(entree).map(([k, v]) => [k, texte(v)])) as T;
}

/** Configuration de graphique (ChartConfig) dont les libellés sont des clés : libellés traduits. */
export function traduireConfig<T extends Record<string, { label?: string; color?: string }>>(
  texte: Texte,
  config: T,
): T {
  return Object.fromEntries(
    Object.entries(config).map(([cle, serie]) => [
      cle,
      serie.label === undefined ? serie : { ...serie, label: texte(serie.label) },
    ]),
  ) as T;
}
