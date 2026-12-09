import { Badge } from "@/components/ui/badge";

import { VARIANTE_CATEGORIE } from "../libelles";
import type { EntreeAudit } from "../types";

/** Action d'une entrée : libellé de l'API, couleur de sa catégorie (jamais la couleur seule). */
export function BadgeAction({ entree }: { entree: EntreeAudit }) {
  return <Badge variant={VARIANTE_CATEGORIE[entree.categorieAction]}>{entree.libelleAction}</Badge>;
}
