import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { lireCycles, lireNiveaux } from "@/modules/referentiel/serveur";
import type { PageApi } from "@/modules/referentiel/types";

import { compteFictif, OPTIONS_FICTIVES, resumesFictifs } from "./fictif";
import { versPerimetres } from "./libelles";
import type { CompteDetail, CompteResume, OptionsAffectation, RoleAttribuable } from "./types";

/**
 * Lectures de l'écran « Utilisateurs » (CU12), côté serveur. À appeler sous <Suspense>.
 * Routes de l'API : SPEC.md du module, section 4 (UtilisateurController, RoleController).
 */

/**
 * Tous les comptes de l'école du jeton, en une page : quelques centaines au plus, que l'écran
 * compte par statut, trie et filtre. Seul `content` est lu (voir referentiel/types.ts, PageApi).
 */
export async function lireComptes(): Promise<CompteResume[]> {
  if (config.sessionFictive) return structuredClone(resumesFictifs());
  const page = await lireApi<PageApi<CompteResume>>("/utilisateurs", {
    // Tri par défaut de l'API : nom, puis prénom.
    parametres: { size: 1000 },
  });
  return page.content;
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
    lireApi<RoleAttribuable[]>("/roles"),
    lireCycles(),
    lireNiveaux(),
  ]);
  return { roles, perimetres: versPerimetres(cycles, niveaux), ecole: nomEcole };
}
