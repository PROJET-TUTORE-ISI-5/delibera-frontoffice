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

/**
 * Règles de la politique de mot de passe (PolitiqueMotDePasse de l'API, extension
 * `reglesNonRespectees` de l'erreur MOT_DE_PASSE_NON_CONFORME).
 */
const REGLES_MOT_DE_PASSE: Record<string, string> = {
  LONGUEUR_MIN: "il est trop court",
  LONGUEUR_MAX: "il est trop long",
  MAJUSCULE: "il manque une majuscule",
  MINUSCULE: "il manque une minuscule",
  CHIFFRE: "il manque un chiffre",
  IDENTIQUE_ACTUEL: "il est identique au mot de passe actuel",
  CONTIENT_IDENTITE: "il contient votre nom, votre prénom ou votre adresse e-mail",
};

/** Message sous le champ quand l'API refuse le mot de passe choisi. */
export function messageMotDePasseNonConforme(regles: unknown): string {
  const motifs = Array.isArray(regles)
    ? regles.flatMap((r) =>
        typeof r === "string" && REGLES_MOT_DE_PASSE[r] ? [REGLES_MOT_DE_PASSE[r]] : [],
      )
    : [];
  if (motifs.length === 0) return "Ce mot de passe ne respecte pas toutes les règles.";
  return `Mot de passe refusé : ${motifs.join(", ")}.`;
}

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
