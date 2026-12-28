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
