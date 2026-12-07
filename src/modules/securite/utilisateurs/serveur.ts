import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { lireCycles, lireNiveaux } from "@/modules/referentiel/serveur";

import { compteFictif, comptesFictifs, OPTIONS_FICTIVES } from "./fictif";
import { versPerimetres } from "./libelles";
import type { CompteDetail, CompteResume, OptionsAffectation, RoleAttribuable } from "./types";

/**
 * Lectures de l'écran « Utilisateurs » (CU12), côté serveur. À appeler sous <Suspense>.
 * Routes [Proposition] : SPEC.md du module, section 4.
 */

/** Tous les comptes de l'école du jeton (quelques centaines au plus : tri et filtres côté écran). */
export async function lireComptes(): Promise<CompteResume[]> {
  if (config.sessionFictive) return structuredClone(comptesFictifs());
  return lireApi<CompteResume[]>("/utilisateurs");
}

/** Fiche d'un compte ; `undefined` si l'identifiant n'est pas valide. */
export async function lireCompte(id: number): Promise<CompteDetail | undefined> {
  if (!Number.isInteger(id) || id < 0) return undefined;
  if (config.sessionFictive) {
    const c = compteFictif(id);
    return c ? structuredClone(c) : undefined;
  }
  return lireApi<CompteDetail>(`/utilisateurs/${id}`);
}

/**
 * Rôles attribuables et périmètres (cycles et niveaux) proposés dans le formulaire. Les périmètres
 * viennent de GET /cycles et GET /niveaux (M3) : l'API n'a pas de route dédiée.
 */
export async function lireOptionsAffectation(nomEcole: string): Promise<OptionsAffectation> {
  if (config.sessionFictive) return OPTIONS_FICTIVES;
  const [roles, cycles, niveaux] = await Promise.all([
    lireApi<RoleAttribuable[]>("/roles", { parametres: { attribuables: true } }),
    lireCycles(),
    lireNiveaux(),
  ]);
  return { roles, perimetres: versPerimetres(cycles, niveaux), ecole: nomEcole };
}
