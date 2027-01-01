import { ROUTES } from "@/lib/routes";

import type { Moi } from "./types";

/**
 * Où conduire un compte connecté sur l'adresse générale (décision 0053 de l'API) : l'espace de son
 * école à l'adresse de celle-ci, ou le choix de l'école s'il en a plusieurs. `undefined` : il reste
 * ici (compte de la plateforme, école sans adresse, site sans domaine).
 */
export function cibleDepuisAdresseGenerale(
  moi: Pick<Moi, "ecole" | "autresEcoles">,
  basePath: string,
): string | undefined {
  const adresse = moi.ecole?.adresse;
  if (!adresse) return undefined;
  if (moi.autresEcoles.some((e) => e.adresse)) return ROUTES.choixEcole;
  return `${adresse}${basePath}/`;
}
