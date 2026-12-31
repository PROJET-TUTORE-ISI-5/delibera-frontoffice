/** Sans accents ni casse, pour comparer « Délibérations » et « deliberations ». */
export function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Vrai si l'un des champs contient le texte cherché (déjà normalisé). */
export function contient(cherche: string, ...champs: (string | null | undefined)[]): boolean {
  return champs.some((c) => c != null && normaliser(c).includes(cherche));
}
