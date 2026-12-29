import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";
import { COOKIE_ACCES } from "@/lib/session/cookies";

import { CODES_CLIENT, erreurDepuisReponse, ErreurApi, estErreurApi } from "./probleme";

type Methode = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type OptionsAppel = {
  methode?: Methode;
  /** Corps JSON de la requête. */
  corps?: unknown;
  /** Paramètres de requête (?anneeId=…) ; les valeurs vides sont ignorées. */
  parametres?: Record<string, string | number | boolean | undefined | null>;
  /**
   * Jeton d'accès à utiliser. Par défaut, celui du cookie de session.
   * `null` pour une route publique (/auth/…).
   */
  jeton?: string | null;
  /**
   * En-têtes supplémentaires. Réservé aux Server Functions de l'authentification, qui transmettent
   * le cookie de renouvellement et l'origine du client web à /auth/renouvellement et /auth/deconnexion.
   */
  enTetes?: Record<string, string>;
};

/** Corps décodé et en-têtes d'une réponse de l'API (le cookie de renouvellement est dans Set-Cookie). */
export type ReponseApi<T> = { donnees: T; enTetes: Headers };

/**
 * Appelle l'API Delibera depuis le serveur Next.js (Server Components, Server Functions, Route
 * Handlers). Le chemin est relatif à /api/v1 : appelerApi("/deliberations/12").
 * Lève une ErreurApi (RFC 9457) pour toute réponse en échec.
 */
export async function appelerApi<T>(chemin: `/${string}`, options: OptionsAppel = {}): Promise<T> {
  return (await appelerApiAvecEnTetes<T>(chemin, options)).donnees;
}

/**
 * Comme appelerApi, mais renvoie aussi les en-têtes de la réponse : les routes /auth/** posent le
 * jeton de renouvellement dans un en-tête Set-Cookie, jamais dans le corps.
 */
export async function appelerApiAvecEnTetes<T>(
  chemin: `/${string}`,
  options: OptionsAppel = {},
): Promise<ReponseApi<T>> {
  const jeton =
    options.jeton !== undefined ? options.jeton : (await cookies()).get(COOKIE_ACCES)?.value;

  const url = new URL(`${config.apiUrl}/api/v1${chemin}`);
  for (const [cle, valeur] of Object.entries(options.parametres ?? {})) {
    if (valeur !== undefined && valeur !== null && valeur !== "")
      url.searchParams.set(cle, String(valeur));
  }

  const enTetes: Record<string, string> = { ...options.enTetes, accept: "application/json" };
  if (jeton) enTetes.authorization = `Bearer ${jeton}`;
  if (options.corps !== undefined) enTetes["content-type"] = "application/json";

  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: options.methode ?? "GET",
      headers: enTetes,
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(config.delaiApi),
    });
  } catch {
    throw new ErreurApi({
      status: 502,
      code: CODES_CLIENT.API_INJOIGNABLE,
      title: "API injoignable",
    });
  }

  if (!reponse.ok) throw await erreurDepuisReponse(reponse);
  // 202 et 204 (mot de passe oublié, réinitialisation, déconnexion) arrivent sans corps.
  let texte: string;
  try {
    texte = await reponse.text();
  } catch {
    throw new ErreurApi({
      status: 502,
      code: CODES_CLIENT.API_INJOIGNABLE,
      title: "API injoignable",
    });
  }
  if (texte.trim() === "") return { donnees: undefined as T, enTetes: reponse.headers };
  try {
    return { donnees: JSON.parse(texte) as T, enTetes: reponse.headers };
  } catch {
    throw new ErreurApi({
      status: 502,
      code: CODES_CLIENT.REPONSE_INVALIDE,
      title: "Réponse illisible",
    });
  }
}

/**
 * Lecture pour un Server Component : une session expirée (401) renvoie vers la page de connexion.
 * Les autres erreurs remontent jusqu'au error.tsx le plus proche.
 */
export async function lireApi<T>(chemin: `/${string}`, options: OptionsAppel = {}): Promise<T> {
  try {
    return await appelerApi<T>(chemin, options);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.estSessionExpiree) redirect(ROUTES.connexion);
    throw erreur;
  }
}

/** Fichier rendu par l'API (PDF, XLSX) : octets, nom tiré de Content-Disposition, type MIME. */
export type FichierApi = { octets: ArrayBuffer; nom: string | null; type: string };

/**
 * Comme appelerApi, pour une route qui rend un fichier (feuille des codes d'accès, décision 0048
 * de l'API) : le corps n'est pas lu comme du JSON.
 */
export async function appelerApiFichier(
  chemin: `/${string}`,
  options: Omit<OptionsAppel, "enTetes"> = {},
): Promise<FichierApi> {
  const jeton =
    options.jeton !== undefined ? options.jeton : (await cookies()).get(COOKIE_ACCES)?.value;
  const url = new URL(`${config.apiUrl}/api/v1${chemin}`);
  for (const [cle, valeur] of Object.entries(options.parametres ?? {})) {
    if (valeur !== undefined && valeur !== null && valeur !== "")
      url.searchParams.set(cle, String(valeur));
  }
  const enTetes: Record<string, string> = { accept: "application/pdf, application/json" };
  if (jeton) enTetes.authorization = `Bearer ${jeton}`;
  if (options.corps !== undefined) enTetes["content-type"] = "application/json";
  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: options.methode ?? "GET",
      headers: enTetes,
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(config.delaiApi),
    });
  } catch {
    throw new ErreurApi({
      status: 502,
      code: CODES_CLIENT.API_INJOIGNABLE,
      title: "API injoignable",
    });
  }
  if (!reponse.ok) throw await erreurDepuisReponse(reponse);
  const disposition = reponse.headers.get("content-disposition") ?? "";
  const nom =
    /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1] ??
    /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  return {
    octets: await reponse.arrayBuffer(),
    nom: nom ? decodeURIComponent(nom) : null,
    type: reponse.headers.get("content-type") ?? "application/octet-stream",
  };
}
