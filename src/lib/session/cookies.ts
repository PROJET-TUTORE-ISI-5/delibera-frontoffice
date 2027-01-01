/**
 * Cookies de session du client web (docs/decisions/0004-bff-jetons-en-cookies.md).
 *
 * Les jetons de l'API ne sont jamais lisibles par le JavaScript du navigateur : ils vivent dans des
 * cookies httpOnly, limités au chemin du client web, et seul le serveur Next.js les envoie à l'API.
 * Ce fichier ne dépend d'aucune API serveur : il est utilisé par proxy.ts, les Route Handlers et les
 * Server Functions.
 */

export const COOKIE_ACCES = "delibera_acces";
export const COOKIE_RENOUVELLEMENT = "delibera_renouvellement";
/**
 * Jeton de renouvellement sur la console de la plateforme (décision 0054 de l'API) : autre nom, et
 * propre à son adresse, pour ne jamais croiser la session partagée des écoles.
 */
export const COOKIE_CONSOLE_RENOUVELLEMENT = "delibera_console_renouvellement";
/**
 * Étape de connexion en cours (code TOTP, changement de mot de passe, enrôlement) : jeton d'étape
 * remis par l'API, valable 5 min, et identité de la personne dont le mot de passe a été vérifié.
 */
export const COOKIE_ETAPE = "delibera_etape";

/**
 * Cookie posé par l'API (Set-Cookie, Path=/api/v1/auth) pour le jeton de renouvellement. Le
 * serveur Next.js le lit dans la réponse et le recopie dans COOKIE_RENOUVELLEMENT, limité à /app :
 * le navigateur ne le reçoit jamais de l'API elle-même.
 */
export const COOKIE_API_RENOUVELLEMENT = "delibera_renouvellement";

/** Marge retirée à la durée du jeton d'accès : le cookie expire avant le jeton. */
export const MARGE_EXPIRATION_S = 30;

/**
 * Jetons d'une session ouverte ou renouvelée. L'API renvoie `jetonAcces` et `expireDans` dans le
 * corps (JetonsReponse) et le jeton de renouvellement dans l'en-tête Set-Cookie.
 */
export type JetonsSession = {
  jetonAcces: string;
  jetonRenouvellement: string;
  /** Durée de validité du jeton d'accès, en secondes (900 pour 15 min). */
  expireDans: number;
  /** Temps restant avant la fin de la session (Max-Age du cookie de l'API), en secondes. */
  dureeRenouvellement?: number;
};

export type OptionsCookie = {
  httpOnly: true;
  sameSite: "strict";
  secure: boolean;
  path: string;
  maxAge: number;
  /** Domaine partagé (décision 0053 de l'API) ; absent : cookie propre à l'adresse. */
  domain?: string;
};

export function optionsCookie(
  basePath: string,
  secure: boolean,
  maxAge: number,
  domaine?: string,
): OptionsCookie {
  const options: OptionsCookie = {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: basePath || "/",
    maxAge,
  };
  return domaine ? { ...options, domain: domaine } : options;
}

/**
 * Cookies à poser pour une session ouverte ou renouvelée. Avec `domaine` (décision 0053 de
 * l'API), le jeton de renouvellement vaut pour toutes les adresses du domaine ; le jeton d'accès,
 * qui porte une seule école, reste propre à l'adresse.
 */
export function cookiesDeSession(
  jetons: JetonsSession,
  reglages: {
    basePath: string;
    secure: boolean;
    dureeRenouvellement: number;
    domaine?: string;
    /** Nom du cookie de renouvellement (décision 0054 : autre nom sur la console). */
    nomRenouvellement?: string;
  },
): Array<{ name: string; value: string; options: OptionsCookie }> {
  const dureeAcces = Math.max(jetons.expireDans - MARGE_EXPIRATION_S, 1);
  // L'API reste seule juge de la fin de session : le cookie ne lui survit jamais.
  const dureeRenouvellement =
    jetons.dureeRenouvellement !== undefined && jetons.dureeRenouvellement > 0
      ? Math.min(jetons.dureeRenouvellement, reglages.dureeRenouvellement)
      : reglages.dureeRenouvellement;
  return [
    {
      name: COOKIE_ACCES,
      value: jetons.jetonAcces,
      options: optionsCookie(reglages.basePath, reglages.secure, dureeAcces),
    },
    {
      name: reglages.nomRenouvellement ?? COOKIE_RENOUVELLEMENT,
      value: jetons.jetonRenouvellement,
      options: optionsCookie(
        reglages.basePath,
        reglages.secure,
        dureeRenouvellement,
        reglages.domaine,
      ),
    },
  ];
}

/**
 * Cookies qui effacent la session : l'accès et l'étape de cette adresse, et le renouvellement,
 * avec le même domaine que celui qui l'a posé (un cookie ne s'efface qu'avec ses attributs).
 */
export function cookiesEffaces(
  basePath: string,
  domaine?: string,
  nomRenouvellement: string = COOKIE_RENOUVELLEMENT,
): Array<{ name: string; value: ""; options: { path: string; maxAge: 0; domain?: string } }> {
  const path = basePath || "/";
  return [COOKIE_ACCES, nomRenouvellement, COOKIE_ETAPE].map((name) => ({
    name,
    value: "" as const,
    options:
      name === nomRenouvellement && domaine
        ? { path, maxAge: 0 as const, domain: domaine }
        : { path, maxAge: 0 as const },
  }));
}

/** Valide la forme des jetons avant d'en faire des cookies. */
export function estJetonsSession(valeur: unknown): valeur is JetonsSession {
  if (typeof valeur !== "object" || valeur === null) return false;
  const v = valeur as Record<string, unknown>;
  return (
    typeof v.jetonAcces === "string" &&
    v.jetonAcces.length > 0 &&
    typeof v.jetonRenouvellement === "string" &&
    v.jetonRenouvellement.length > 0 &&
    typeof v.expireDans === "number" &&
    v.expireDans > 0
  );
}

/**
 * Jeton de renouvellement lu dans les en-têtes Set-Cookie d'une réponse de l'API.
 * Un cookie vidé (déconnexion, refus) ou absent donne `undefined`.
 */
export function jetonRenouvellementDepuis(
  setCookies: readonly string[],
): { valeur: string; maxAge?: number } | undefined {
  for (const ligne of setCookies) {
    const [paire = "", ...attributs] = ligne.split(";");
    const egal = paire.indexOf("=");
    if (egal < 0 || paire.slice(0, egal).trim() !== COOKIE_API_RENOUVELLEMENT) continue;
    const valeur = paire.slice(egal + 1).trim();
    if (!valeur) return undefined;
    const maxAge = attributs
      .map((a) => a.trim().split("="))
      .find(([nom]) => nom?.toLowerCase() === "max-age")?.[1];
    const secondes = maxAge !== undefined ? Number.parseInt(maxAge, 10) : Number.NaN;
    return Number.isFinite(secondes) ? { valeur, maxAge: secondes } : { valeur };
  }
  return undefined;
}

/**
 * Jetons d'une session à partir d'une réponse de l'API : `{ jetonAcces, expireDans }` dans le
 * corps, jeton de renouvellement dans Set-Cookie. `undefined` si l'un des deux manque.
 */
export function jetonsDepuisReponse(
  corps: unknown,
  setCookies: readonly string[],
): JetonsSession | undefined {
  if (typeof corps !== "object" || corps === null) return undefined;
  const { jetonAcces, expireDans } = corps as Record<string, unknown>;
  const renouvellement = jetonRenouvellementDepuis(setCookies);
  if (!renouvellement) return undefined;
  const jetons = {
    jetonAcces,
    expireDans,
    jetonRenouvellement: renouvellement.valeur,
    dureeRenouvellement: renouvellement.maxAge,
  };
  return estJetonsSession(jetons) ? jetons : undefined;
}

/** En-tête Cookie d'une requête, avec certains cookies remplacés (après un renouvellement). */
export function remplacerCookies(
  existants: Array<{ name: string; value: string }>,
  nouveaux: Record<string, string>,
): string {
  const conserves = existants.filter((c) => !(c.name in nouveaux));
  return [...conserves, ...Object.entries(nouveaux).map(([name, value]) => ({ name, value }))]
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}
