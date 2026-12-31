import {
  cookiesDeSession,
  COOKIE_ACCES,
  estJetonsSession,
  type JetonsSession,
  type OptionsCookie,
} from "./cookies";

/**
 * Session de l'espace étudiant (décision 0048 de l'API), séparée de celle du personnel : ses
 * propres cookies httpOnly, et un jeton de renouvellement que l'API rend dans le corps de la
 * réponse (pas de cookie de l'API). Fichier sans API serveur : utilisé par proxy.ts aussi.
 */

export const COOKIE_ETUDIANT_ACCES = "delibera_etudiant_acces";
export const COOKIE_ETUDIANT_RENOUVELLEMENT = "delibera_etudiant_renouvellement";

export function cookiesEtudiant(
  jetons: JetonsSession,
  reglages: { basePath: string; secure: boolean; dureeRenouvellement: number },
): Array<{ name: string; value: string; options: OptionsCookie }> {
  return cookiesDeSession(jetons, reglages).map((c) => ({
    ...c,
    name: c.name === COOKIE_ACCES ? COOKIE_ETUDIANT_ACCES : COOKIE_ETUDIANT_RENOUVELLEMENT,
  }));
}

/**
 * POST /auth/etudiant/renouvellement : nouveaux jetons, l'ancien jeton de renouvellement ne sert
 * plus. `undefined` si la session est expirée, révoquée ou l'API injoignable.
 */
export async function renouvelerEtudiant(
  apiUrl: string,
  jetonRenouvellement: string,
  delaiMs: number,
): Promise<JetonsSession | undefined> {
  try {
    const reponse = await fetch(`${apiUrl}/api/v1/auth/etudiant/renouvellement`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ jetonRenouvellement }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(delaiMs),
    });
    if (!reponse.ok) return undefined;
    const corps: unknown = await reponse.json().catch(() => undefined);
    return estJetonsSession(corps) ? corps : undefined;
  } catch {
    return undefined;
  }
}
