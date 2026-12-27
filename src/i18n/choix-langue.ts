import { COOKIE_LANGUE, DUREE_COOKIE_LANGUE, type Langue } from "./langues";

/**
 * Enregistre la langue choisie dans ce navigateur (décision 0018) puis recharge la page : le
 * layout racine dépend de la langue, une navigation côté client ne suffirait pas.
 */
export function enregistrerLangue(langue: Langue, recharger: () => void = () => location.reload()) {
  const chemin = process.env.NEXT_PUBLIC_BASE_PATH || "/";
  const securise = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${COOKIE_LANGUE}=${langue}; path=${chemin}; max-age=${DUREE_COOKIE_LANGUE}; samesite=lax${securise}`;
  recharger();
}
