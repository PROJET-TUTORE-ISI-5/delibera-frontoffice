/**
 * Thème de l'interface (fiche 0018) : clair, sombre, ou celui du système (par défaut). Le choix
 * est retenu dans le navigateur (localStorage), propre à chaque appareil ; aucune donnée n'est
 * envoyée à l'API. Le thème sombre pose la classe `dark` sur <html>, que lisent la variante
 * `dark:` et le bloc `.dark` du thème généré par delibera-ui.
 */

export const THEMES = ["clair", "sombre", "systeme"] as const;
export type Theme = (typeof THEMES)[number];

/** Thème réellement affiché, une fois « système » résolu. */
export type ThemeApplique = "clair" | "sombre";

export const CLE_THEME = "delibera:theme";
export const THEME_PAR_DEFAUT: Theme = "systeme";
export const REQUETE_SOMBRE = "(prefers-color-scheme: dark)";

/** Émis dans l'onglet quand le choix change (l'événement `storage` ne vient que des autres onglets). */
export const EVENEMENT_THEME = "delibera:theme";

export function estTheme(valeur: unknown): valeur is Theme {
  return typeof valeur === "string" && (THEMES as readonly string[]).includes(valeur);
}

/** Choix enregistré ; « système » s'il n'y en a pas, s'il est illisible ou si le stockage est refusé. */
export function lireTheme(): Theme {
  try {
    const valeur = window.localStorage.getItem(CLE_THEME);
    return estTheme(valeur) ? valeur : THEME_PAR_DEFAUT;
  } catch {
    return THEME_PAR_DEFAUT;
  }
}

export function systemeEstSombre(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(REQUETE_SOMBRE).matches;
}

export function resoudre(theme: Theme, systemeSombre: boolean): ThemeApplique {
  if (theme === "systeme") return systemeSombre ? "sombre" : "clair";
  return theme;
}

/** Pose ou retire la classe `dark` et règle `color-scheme` (barres de défilement, champs natifs). */
export function appliquerTheme(theme: Theme): ThemeApplique {
  const applique = resoudre(theme, systemeEstSombre());
  const racine = document.documentElement;
  racine.classList.toggle("dark", applique === "sombre");
  racine.style.colorScheme = applique === "sombre" ? "dark" : "light";
  return applique;
}

/** Enregistre le choix (« système » efface la clé), l'applique et prévient l'onglet. */
export function enregistrerTheme(theme: Theme): void {
  try {
    if (theme === THEME_PAR_DEFAUT) window.localStorage.removeItem(CLE_THEME);
    else window.localStorage.setItem(CLE_THEME, theme);
  } catch {
    // Stockage refusé (navigation privée stricte) : le choix vaut pour cette page seulement.
  }
  appliquerTheme(theme);
  window.dispatchEvent(new Event(EVENEMENT_THEME));
}

/**
 * Script exécuté dans <head>, avant le premier affichage : évite l'éclair de thème clair au
 * chargement d'une page en thème sombre. Même logique que `lireTheme` et `appliquerTheme`,
 * réécrite sans dépendance parce qu'elle part telle quelle dans le HTML.
 */
export const SCRIPT_THEME = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  CLE_THEME,
)});var s=t==="sombre"||(t!=="clair"&&window.matchMedia(${JSON.stringify(
  REQUETE_SOMBRE,
)}).matches);var r=document.documentElement;if(s)r.classList.add("dark");r.style.colorScheme=s?"dark":"light";}catch(e){}})();`;
