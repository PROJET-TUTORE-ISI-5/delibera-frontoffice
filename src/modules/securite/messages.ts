/**
 * Textes de l'authentification qui dépendent d'une réponse de l'API (M1). Fonctions pures,
 * partagées par les Server Functions et les tests.
 */

/** Échec de connexion : toujours le même message, quel que soit le motif (CU00). */
export const MESSAGE_IDENTIFIANTS =
  "Adresse e-mail ou mot de passe incorrect, ou compte indisponible.";

/** Précision affichée sous le message neutre (maquette « Connexion – échec »). */
export const AIDE_IDENTIFIANTS =
  "Vérifiez votre saisie. Après 5 échecs consécutifs, un compte est verrouillé 15 minutes. Mot de passe oublié ? Demandez un lien de réinitialisation.";

/** Message sous un code faux, avec le nombre d'essais restants quand l'API le donne. */
export function messageCodeIncorrect(tentativesRestantes: unknown): string {
  if (
    typeof tentativesRestantes !== "number" ||
    !Number.isInteger(tentativesRestantes) ||
    tentativesRestantes < 0
  ) {
    return "Code incorrect ou expiré.";
  }
  const essais = tentativesRestantes > 1 ? "tentatives" : "tentative";
  return `Code incorrect ou expiré. Il vous reste ${tentativesRestantes} ${essais} avant le verrouillage du compte (15 min).`;
}
