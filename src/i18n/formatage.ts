import { useLocale } from "next-intl";
import { useMemo } from "react";

import { creerFormatage, type Formatage } from "@/lib/format";

/**
 * Mise en forme des notes et des dates dans la langue de l'interface, pour un composant (client
 * ou serveur synchrone). Server Component asynchrone : `lireFormatage` (formatage-serveur.ts).
 */
export function useFormatage(): Formatage {
  const langue = useLocale();
  return useMemo(() => creerFormatage(langue), [langue]);
}
