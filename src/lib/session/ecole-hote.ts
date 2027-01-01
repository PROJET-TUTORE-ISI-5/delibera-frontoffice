/**
 * Une adresse par école (décision 0053 de l'API) : `<code>.delibera.space` ouvre l'espace de
 * l'école de ce code, `delibera.space` l'accueil et la connexion générale.
 *
 * - Le nom d'hôte donne l'école : son premier libellé, s'il est un code possible et non réservé.
 * - Le cookie du jeton de renouvellement vaut pour tout le domaine : la session est partagée entre
 *   les adresses, sans nouvelle connexion.
 * - Le cookie du jeton d'accès reste propre à chaque adresse, car le jeton porte une seule école
 *   active. Après une connexion ou un renouvellement sur l'adresse d'une école, la session est
 *   alignée sur cette école (POST /moi/ecole-active, décision 0044).
 *
 * Sans domaine configuré (DELIBERA_DOMAINE vide, accès par l'adresse IP), rien ne change.
 * Ce module ne dépend d'aucune API serveur : proxy.ts, le relais et les Server Functions
 * l'utilisent.
 */

/** Premiers libellés réservés aux adresses de la plateforme (décision 0053 de l'API). */
export const SOUS_DOMAINES_RESERVES: readonly string[] = [
  "www",
  "api",
  "ui",
  "app",
  "admin",
  "mail",
];

const LIBELLE_CODE = /^[a-z0-9][a-z0-9-]{0,18}[a-z0-9]$/;

/** Nom d'hôte de la requête, sans port, en minuscules (derrière Nginx : X-Forwarded-Host). */
export function hoteDeLaRequete(enTetes: Headers, adresse?: { host: string }): string | undefined {
  const premier = (nom: string) => enTetes.get(nom)?.split(",")[0]?.trim() || undefined;
  const hote = premier("x-forwarded-host") ?? premier("host") ?? (adresse?.host || undefined);
  return hote?.replace(/:\d+$/, "").toLowerCase();
}

/** Code de l'école de l'adresse (en majuscules, comme l'API l'enregistre), sinon rien. */
export function codeEcoleDeLHote(
  hote: string | undefined,
  domaine: string | undefined,
): string | undefined {
  if (!hote || !domaine || !hote.endsWith(`.${domaine}`)) return undefined;
  const libelle = hote.slice(0, -(domaine.length + 1));
  if (!LIBELLE_CODE.test(libelle) || SOUS_DOMAINES_RESERVES.includes(libelle)) return undefined;
  return libelle.toUpperCase();
}

/** Domaine des cookies partagés : le domaine configuré, si la requête y arrive ; sinon rien. */
export function domaineDesCookies(
  hote: string | undefined,
  domaine: string | undefined,
): string | undefined {
  if (!hote || !domaine) return undefined;
  return hote === domaine || hote.endsWith(`.${domaine}`) ? domaine : undefined;
}

/** Adresse générale du client web (accueil et connexion générale). */
export function adresseGenerale(protocole: string, domaine: string, basePath: string): string {
  return `${protocole.replace(/:$/, "")}://${domaine}${basePath}/`;
}

/**
 * Alignement de la session sur l'école de l'adresse :
 *  - `inchange` : le jeton porte déjà cette école, ou l'alignement n'a pas pu se faire (l'API
 *    reste seule juge de chaque requête) ;
 *  - `change` : nouveau jeton d'accès pour cette école ;
 *  - `inaccessible` : le compte n'a pas accès à cette école (ou c'est la plateforme).
 */
export type Alignement =
  | { statut: "inchange" }
  | { statut: "change"; jetonAcces: string; expireDans: number }
  | { statut: "inaccessible" };

type EcoleDuCompte = { id: number; code?: string | null };

/** Aligne la session sur l'école `code` : GET /moi, puis au besoin POST /moi/ecole-active. */
export async function alignerSurEcole(
  apiUrl: string,
  jetonAcces: string,
  code: string,
  delaiMs: number,
): Promise<Alignement> {
  try {
    const enTetes = { accept: "application/json", authorization: `Bearer ${jetonAcces}` };
    const moi = await fetch(`${apiUrl}/api/v1/moi`, {
      headers: enTetes,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(delaiMs),
    });
    if (!moi.ok) return { statut: "inchange" };
    const compte = (await moi.json()) as {
      ecole?: EcoleDuCompte | null;
      autresEcoles?: EcoleDuCompte[];
    };
    const memeCode = (e: EcoleDuCompte | null | undefined) => e?.code?.toUpperCase() === code;
    if (memeCode(compte.ecole)) return { statut: "inchange" };
    const cible = (compte.autresEcoles ?? []).find(memeCode);
    if (!cible) return { statut: "inaccessible" };
    const changement = await fetch(`${apiUrl}/api/v1/moi/ecole-active`, {
      method: "POST",
      headers: { ...enTetes, "content-type": "application/json" },
      body: JSON.stringify({ ecoleId: cible.id }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(delaiMs),
    });
    if (!changement.ok) return { statut: "inaccessible" };
    const jetons = (await changement.json()) as { jetonAcces?: unknown; expireDans?: unknown };
    if (typeof jetons.jetonAcces !== "string" || typeof jetons.expireDans !== "number") {
      return { statut: "inchange" };
    }
    return { statut: "change", jetonAcces: jetons.jetonAcces, expireDans: jetons.expireDans };
  } catch {
    return { statut: "inchange" };
  }
}
