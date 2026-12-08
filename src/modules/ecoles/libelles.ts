import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import type { ComptesEcole, Ecole, StatutEcole } from "./types";

/** Libellés et mise en forme de la console (CU15). Aucune règle métier. */

export const STATUT_ECOLE: Record<
  StatutEcole,
  { libelle: string; variante: "success-soft" | "danger-soft" }
> = {
  ACTIVE: { libelle: "Active", variante: "success-soft" },
  SUSPENDUE: { libelle: "Suspendue", variante: "danger-soft" },
};

export type FiltreStatut = "TOUTES" | StatutEcole;

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Filtre « toutes / actives / suspendues » et recherche par code, sigle ou nom (sans casse ni
 * accents). L'API ne filtre pas : la console charge toutes les écoles, quelques dizaines au plus.
 */
export function filtrerEcoles(
  ecoles: readonly Ecole[],
  statut: FiltreStatut,
  recherche: string,
): Ecole[] {
  const terme = sansAccents(recherche.trim());
  return ecoles.filter(
    (e) =>
      (statut === "TOUTES" || e.statut === statut) &&
      (terme === "" || sansAccents(`${e.code} ${e.sigle} ${e.nom}`).includes(terme)),
  );
}

export function compterParStatut(ecoles: readonly Ecole[]): Record<FiltreStatut, number> {
  return {
    TOUTES: ecoles.length,
    ACTIVE: ecoles.filter((e) => e.statut === "ACTIVE").length,
    SUSPENDUE: ecoles.filter((e) => e.statut === "SUSPENDUE").length,
  };
}

/** Détail de la colonne « Comptes » : « 3 actifs, 1 en attente d'activation, 0 désactivé ». */
export function detailComptes(c: ComptesEcole): string {
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  return [
    pluriel(c.actifs, "actif"),
    `${c.enAttenteActivation} en attente d’activation`,
    pluriel(c.desactives, "désactivé"),
  ].join(", ");
}

/**
 * Fuseaux horaires IANA proposés à la création, celui par défaut de l'API en premier. L'API
 * vérifie le fuseau (FUSEAU_HORAIRE_INVALIDE).
 */
export function fuseauxHoraires(): string[] {
  const tous =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [FUSEAU_PAR_DEFAUT];
  return [FUSEAU_PAR_DEFAUT, ...tous.filter((f) => f !== FUSEAU_PAR_DEFAUT)];
}
