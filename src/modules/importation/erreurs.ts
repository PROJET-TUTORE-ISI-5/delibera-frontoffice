import { estErreurApi } from "@/lib/api/probleme";

/**
 * Message d'une erreur de M5 : clé du catalogue, traduite par l'écran (décision 0019) (SPEC.md § 5). Le `detail` de l'API est repris quand il précise le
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
  if (!estErreurApi(erreur)) return { message: "importation.erreurs.inattendue" };
  const detail = erreur.probleme.detail;
  switch (erreur.code) {
    case "ANNEE_NON_OUVERTE":
      return {
        message: detail ?? "importation.erreurs.anneeNonOuverte",
        referentiel: true,
      };
    case "FORMAT_NON_RECONNU":
    case "FICHIER_ILLISIBLE":
    case "FICHIER_VIDE":
    case "ENTETES_INVALIDES":
      return {
        message: detail ?? "importation.erreurs.illisible",
        modele: true,
      };
    case "IMPORT_DEJA_VALIDE":
      return { message: detail ?? "importation.erreurs.dejaValide", reprendre: true };
    default:
      break;
  }
  if (erreur.status === 413) return { message: "importation.erreurs.tropGros" };
  if (erreur.status === 404 && etape === "validation") {
    return {
      message: "importation.erreurs.expire",
      reprendre: true,
    };
  }
  if (erreur.status === 502) {
    return { message: "importation.erreurs.injoignable" };
  }
  return { message: erreur.probleme.detail ?? `erreursApi.statuts.${erreur.status}` };
}
