/**
 * Langues de l'interface (décision 0019) : français par défaut, anglais en seconde langue.
 * La langue n'apparaît pas dans l'URL : le proxy la lit dans le cookie DELIBERA_LANGUE, à défaut
 * dans l'en-tête Accept-Language du navigateur, et réécrit la requête vers /{langue}/… en interne.
 */
export const LANGUES = ["fr", "en"] as const;

export type Langue = (typeof LANGUES)[number];

export const LANGUE_PAR_DEFAUT: Langue = "fr";

/** Cookie du choix fait par l'utilisateur ; absent : langue du navigateur. */
export const COOKIE_LANGUE = "DELIBERA_LANGUE";

/** Un an : le choix est une préférence durable de ce navigateur. */
export const DUREE_COOKIE_LANGUE = 60 * 60 * 24 * 365;

/**
 * Balise utilisée pour la mise en forme des nombres et des dates. L'anglais suit l'usage
 * britannique (jour/mois/année), plus proche de celui des écoles que l'usage américain.
 */
export const BALISE_INTL: Record<Langue, string> = { fr: "fr-FR", en: "en-GB" };

/** Nom de chaque langue dans cette langue : c'est ainsi qu'on la reconnaît dans un sélecteur. */
export const NOM_LANGUE: Record<Langue, string> = { fr: "Français", en: "English" };

export function estLangue(valeur: unknown): valeur is Langue {
  return typeof valeur === "string" && (LANGUES as readonly string[]).includes(valeur);
}

/**
 * Première langue proposée de l'en-tête Accept-Language (« en-US,en;q=0.9,fr;q=0.8 »), dans
 * l'ordre des préférences ; aucune : undefined.
 */
export function langueDuNavigateur(acceptLanguage: string | null | undefined): Langue | undefined {
  if (!acceptLanguage) return undefined;
  const preferences = acceptLanguage
    .split(",")
    .map((partie, rang) => {
      const [balise = "", ...parametres] = partie.trim().split(";");
      const q = parametres.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)?.[1]).find(Boolean);
      return { langue: balise.trim().toLowerCase().split("-")[0], q: q ? Number(q) : 1, rang };
    })
    .filter((p) => p.q > 0)
    .sort((a, b) => b.q - a.q || a.rang - b.rang);
  return preferences.map((p) => p.langue).find(estLangue);
}

/** Langue d'une requête : choix enregistré, sinon langue du navigateur, sinon le français. */
export function langueDeLaRequete(
  cookie: string | undefined,
  acceptLanguage: string | null | undefined,
): Langue {
  if (estLangue(cookie)) return cookie;
  return langueDuNavigateur(acceptLanguage) ?? LANGUE_PAR_DEFAUT;
}
