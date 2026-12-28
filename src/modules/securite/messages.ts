import type { TraducteurLibre } from "@/i18n/cles";

/**
 * Textes de l'authentification qui dépendent d'une réponse de l'API (M1). Fonctions pures,
 * partagées par les Server Functions et les tests ; `t` traduit dans la langue de l'interface
 * (catalogue « securite.serveur », décision 0019).
 */

/** Règles de la politique de mot de passe (PolitiqueMotDePasse de l'API). */
const REGLES_MOT_DE_PASSE = [
  "LONGUEUR_MIN",
  "LONGUEUR_MAX",
  "MAJUSCULE",
  "MINUSCULE",
  "CHIFFRE",
  "IDENTIQUE_ACTUEL",
  "CONTIENT_IDENTITE",
] as const;

function estRegle(valeur: unknown): valeur is (typeof REGLES_MOT_DE_PASSE)[number] {
  return (REGLES_MOT_DE_PASSE as readonly unknown[]).includes(valeur);
}

/**
 * Message sous le champ quand l'API refuse le mot de passe choisi (extension
 * `reglesNonRespectees` de l'erreur MOT_DE_PASSE_NON_CONFORME).
 */
export function messageMotDePasseNonConforme(t: TraducteurLibre, regles: unknown): string {
  const motifs = Array.isArray(regles)
    ? regles.filter(estRegle).map((r) => t(`securite.serveur.reglesMotDePasse.${r}` as never))
    : [];
  if (motifs.length === 0) return t("securite.serveur.motDePasseNonConforme" as never);
  return t(
    "securite.serveur.motDePasseRefuseMotifs" as never,
    { motifs: motifs.join(", ") } as never,
  );
}

/** Message sous un code faux, avec le nombre d'essais restants quand l'API le donne. */
export function messageCodeIncorrect(t: TraducteurLibre, tentativesRestantes: unknown): string {
  if (
    typeof tentativesRestantes !== "number" ||
    !Number.isInteger(tentativesRestantes) ||
    tentativesRestantes < 0
  ) {
    return t("securite.serveur.codeIncorrect" as never);
  }
  return t(
    "securite.serveur.codeIncorrectTentatives" as never,
    { tentatives: tentativesRestantes } as never,
  );
}
