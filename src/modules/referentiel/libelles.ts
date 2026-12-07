import type { ComboboxOption } from "@/components/ui/combobox";

import type { Niveau } from "./types";

/**
 * Mise en forme de la structure (cycles et niveaux) pour l'écran. Aucune règle métier : l'ordre et
 * la chaîne des niveaux suivants sont ceux que l'API renvoie ; le client ne contrôle ni les boucles
 * ni les précédents (CHAINE_NIVEAUX_EN_BOUCLE, NIVEAU_DEJA_PRECEDE).
 */

/** Niveaux d'un cycle, par numéro puis par code. */
export function niveauxDuCycle(niveaux: readonly Niveau[], cycleId: number): Niveau[] {
  return niveaux
    .filter((n) => n.cycleId === cycleId)
    .sort((a, b) => a.numero - b.numero || a.code.localeCompare(b.code));
}

export type EtapeParcours = {
  id: number;
  libelle: string;
  diplomant: boolean;
  /** Le niveau appartient à un autre cycle (L3 → M1). */
  autreCycle?: string;
};

/**
 * Parcours d'un cycle tels que les décrit la chaîne des niveaux suivants : chaque parcours part
 * d'un niveau du cycle qu'aucun niveau du cycle ne précède, et suit les niveaux suivants. Un niveau
 * suivant hors du cycle termine le parcours (il est affiché avec son cycle).
 */
export function parcoursDuCycle(niveaux: readonly Niveau[], cycleId: number): EtapeParcours[][] {
  const parId = new Map(niveaux.map((n) => [n.id, n]));
  const duCycle = niveauxDuCycle(niveaux, cycleId);
  const precedes = new Set(
    duCycle.map((n) => n.niveauSuivantId).filter((id): id is number => id !== null),
  );
  const departs = duCycle.filter((n) => !precedes.has(n.id));
  // Chaîne sans départ (boucle refusée par l'API, données incohérentes) : on part du premier.
  if (departs.length === 0 && duCycle.length > 0) departs.push(duCycle[0]!);

  return departs.map((depart) => {
    const etapes: EtapeParcours[] = [];
    const vus = new Set<number>();
    let courant: Niveau | undefined = depart;
    while (courant && !vus.has(courant.id)) {
      vus.add(courant.id);
      if (courant.cycleId !== cycleId) {
        etapes.push({
          id: courant.id,
          libelle: courant.libelle,
          diplomant: courant.diplomant,
          autreCycle: courant.cycleLibelle,
        });
        break;
      }
      etapes.push({ id: courant.id, libelle: courant.libelle, diplomant: courant.diplomant });
      courant = courant.niveauSuivantId === null ? undefined : parId.get(courant.niveauSuivantId);
    }
    return etapes;
  });
}

/** Valeur du choix « aucun niveau suivant » dans le formulaire. */
export const SANS_SUIVANT = "";

/**
 * Choix du niveau suivant : tous les niveaux de l'école, y compris d'autres cycles (L3 → M1),
 * sauf le niveau édité lui-même. L'API refuse les boucles et les niveaux déjà précédés.
 */
export function optionsNiveauSuivant(
  niveaux: readonly Niveau[],
  niveauEdite?: number,
): ComboboxOption[] {
  const autres = niveaux
    .filter((n) => n.id !== niveauEdite)
    .sort(
      (a, b) =>
        a.cycleLibelle.localeCompare(b.cycleLibelle) ||
        a.numero - b.numero ||
        a.code.localeCompare(b.code),
    )
    .map((n) => ({
      value: String(n.id),
      label: `${n.libelle} (${n.code})`,
      description: n.cycleLibelle,
    }));
  return [
    { value: SANS_SUIVANT, label: "Aucun : fin de parcours", description: "Sortie de parcours" },
    ...autres,
  ];
}

/** Libellé du niveau suivant dans le tableau. */
export function libelleSuivant(niveau: Niveau, niveaux: readonly Niveau[]): string {
  if (niveau.niveauSuivantId === null) return "Fin de parcours";
  const suivant = niveaux.find((n) => n.id === niveau.niveauSuivantId);
  if (!suivant) return niveau.niveauSuivantCode ?? "—";
  return suivant.cycleId === niveau.cycleId
    ? suivant.libelle
    : `${suivant.libelle} (${suivant.cycleLibelle})`;
}
