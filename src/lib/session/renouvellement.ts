import { COOKIE_API_RENOUVELLEMENT, jetonsDepuisReponse, type JetonsSession } from "./cookies";

/**
 * Issue d'un renouvellement :
 *  - `renouvele` : nouveaux jetons à poser ;
 *  - `concurrent` : un autre onglet vient de renouveler la même session (401
 *    RENOUVELLEMENT_CONCURRENT) ; ses cookies sont les bons, il ne faut pas fermer la session ;
 *  - `refuse` : session expirée, révoquée, inactive depuis plus de 30 min, origine refusée, ou API
 *    injoignable.
 */
export type IssueRenouvellement =
  { statut: "renouvele"; jetons: JetonsSession } | { statut: "concurrent" } | { statut: "refuse" };

/**
 * Renouvelle la session auprès de l'API (CU00, BNF05). Utilisé par proxy.ts (navigation) et par le
 * relais /api (appels du navigateur).
 *
 * Contrat (Swagger, opération `renouveler`) : POST /api/v1/auth/renouvellement, sans corps, avec le
 * cookie `delibera_renouvellement` et un en-tête Origin autorisé par l'API. Réponse :
 * `{ jetonAcces, expireDans }` et un nouveau cookie de renouvellement (Set-Cookie).
 */
export async function renouvelerJetons(
  apiUrl: string,
  jetonRenouvellement: string,
  delaiMs: number,
  origine: string | undefined,
): Promise<IssueRenouvellement> {
  try {
    const enTetes: Record<string, string> = {
      accept: "application/json",
      cookie: `${COOKIE_API_RENOUVELLEMENT}=${jetonRenouvellement}`,
    };
    if (origine) enTetes.origin = origine;
    const reponse = await fetch(`${apiUrl}/api/v1/auth/renouvellement`, {
      method: "POST",
      headers: enTetes,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(delaiMs),
    });
    const corps: unknown = await reponse.json().catch(() => undefined);
    if (!reponse.ok) {
      const code =
        typeof corps === "object" && corps !== null
          ? (corps as Record<string, unknown>).code
          : undefined;
      return code === "RENOUVELLEMENT_CONCURRENT" ? { statut: "concurrent" } : { statut: "refuse" };
    }
    const jetons = jetonsDepuisReponse(corps, reponse.headers.getSetCookie());
    return jetons ? { statut: "renouvele", jetons } : { statut: "refuse" };
  } catch {
    return { statut: "refuse" };
  }
}
