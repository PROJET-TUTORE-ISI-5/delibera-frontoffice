/**
 * Origine publique du client web (« http://15.188.107.127 »), telle que le navigateur la voit.
 *
 * L'API n'accepte /auth/renouvellement et /auth/deconnexion avec le cookie que si l'en-tête Origin
 * figure dans sa liste DELIBERA_CORS_ORIGINES. Le serveur Next.js appelle l'API à la place du
 * navigateur : il reconstitue cette origine d'après la requête reçue (derrière Nginx, en-têtes
 * X-Forwarded-Proto et Host), ou à défaut d'après l'adresse demandée.
 */
export function origineClient(
  enTetes: Headers,
  adresse?: { protocol: string; host: string },
  protocoleParDefaut = "http",
): string | undefined {
  const premier = (nom: string) => enTetes.get(nom)?.split(",")[0]?.trim() || undefined;
  const hote = premier("x-forwarded-host") ?? premier("host") ?? (adresse?.host || undefined);
  if (!hote) return undefined;
  const protocole = premier("x-forwarded-proto") ?? (adresse?.protocol || protocoleParDefaut);
  return `${protocole.replace(/:$/, "")}://${hote}`;
}
