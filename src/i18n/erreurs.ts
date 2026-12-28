import { useTranslations } from "next-intl";

import type { ProblemDetail } from "@/lib/api/probleme";

/** Ce qu'il faut d'une erreur de l'API pour la décrire : son code, son statut, son détail. */
export type ErreurATraduire = Pick<ProblemDetail, "code" | "status" | "detail">;

type Traducteur = ReturnType<typeof useTranslations<"erreursApi">>;

/**
 * Message d'une erreur de l'API dans la langue de l'interface (décision 0019), toujours à partir
 * du `code` (AGENT.md §7.3) : traduction du code ; sinon le `detail` de l'API (en français) ;
 * sinon le message générique du statut.
 */
export function traduireErreur(t: Traducteur, erreur: ErreurATraduire): string {
  const cleCode = `codes.${erreur.code}` as const;
  if (erreur.code && t.has(cleCode as never)) return t(cleCode as never);
  if (erreur.detail) return erreur.detail;
  const cleStatut = `statuts.${erreur.status}` as const;
  return t.has(cleStatut as never) ? t(cleStatut as never) : t("inattendue");
}

/** `traduireErreur` lié à la langue du composant. */
export function useMessageErreur(): (erreur: ErreurATraduire) => string {
  const t = useTranslations("erreursApi");
  return (erreur) => traduireErreur(t, erreur);
}
