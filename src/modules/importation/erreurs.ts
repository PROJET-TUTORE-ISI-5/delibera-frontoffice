import { estErreurApi } from "@/lib/api/probleme";

/**
 * Message d'une erreur de M5 (SPEC.md § 5). Le `detail` de l'API est repris quand il précise le
 * motif ; certains cas ajoutent une suite à donner.
 */
export type ErreurImport = {
  message: string;
  /** Aperçu expiré ou déjà validé : proposer de téléverser à nouveau le fichier. */
  reprendre?: boolean;
  /** Année non ouverte : lien vers le référentiel. */
  referentiel?: boolean;
  /** Format non reconnu : lien vers le modèle. */
  modele?: boolean;
};

/** `etape` : le 404 d'une validation signale un aperçu expiré, pas une année inconnue. */
export function erreurImport(erreur: unknown, etape: "analyse" | "validation"): ErreurImport {
  if (!estErreurApi(erreur)) return { message: "Erreur inattendue. Réessayez." };
  const detail = erreur.probleme.detail;
  switch (erreur.code) {
    case "ANNEE_NON_OUVERTE":
      return {
        message: detail ?? "L’année académique n’est pas ouverte : ouvrez-la dans le référentiel.",
        referentiel: true,
      };
    case "FORMAT_NON_RECONNU":
    case "FICHIER_ILLISIBLE":
    case "FICHIER_VIDE":
    case "ENTETES_INVALIDES":
      return {
        message: detail ?? "Ce fichier n’est pas lisible : partez du modèle (.xlsx ou .csv UTF-8).",
        modele: true,
      };
    case "IMPORT_DEJA_VALIDE":
      return { message: detail ?? "Cet import est déjà validé.", reprendre: true };
    default:
      break;
  }
  if (erreur.status === 413) return { message: "Le fichier dépasse 10 Mo." };
  if (erreur.status === 404 && etape === "validation") {
    return {
      message: "Cet aperçu a expiré (24 heures) : téléversez à nouveau le fichier.",
      reprendre: true,
    };
  }
  if (erreur.status === 502) {
    return { message: "Le serveur est injoignable : rien n’a été enregistré. Réessayez." };
  }
  return { message: erreur.messageUtilisateur };
}
