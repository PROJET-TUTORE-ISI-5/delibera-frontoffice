/**
 * Messages produits loin de l'affichage (schémas zod, fonctions pures) : ils portent une clé du
 * catalogue, avec ses variables, et sont traduits là où l'on connaît la langue (décision 0019).
 * Un texte qui n'est pas une clé connue s'affiche tel quel.
 */

const SEPARATEUR = "|";

export type ValeursMessage = Record<string, string | number>;

/** Traducteur minimal : celui de next-intl, sans espace de noms. */
export type TraducteurLibre = {
  (cle: never, valeurs?: never): string;
  has(cle: never): boolean;
};

/** « validation.auMoinsCaracteres » + { min: 10 } -> « validation.auMoinsCaracteres|{"min":10} ». */
export function cleMessage(cle: string, valeurs?: ValeursMessage): string {
  return valeurs ? `${cle}${SEPARATEUR}${JSON.stringify(valeurs)}` : cle;
}

function lireCleMessage(texte: string): { cle: string; valeurs?: ValeursMessage } {
  const position = texte.indexOf(SEPARATEUR);
  if (position < 0) return { cle: texte };
  try {
    return {
      cle: texte.slice(0, position),
      valeurs: JSON.parse(texte.slice(position + 1)) as ValeursMessage,
    };
  } catch {
    return { cle: texte };
  }
}

/** Traduit une clé produite par `cleMessage` ; tout autre texte est rendu tel quel. */
export function traduireMessage(t: TraducteurLibre, texte: string): string {
  const { cle, valeurs } = lireCleMessage(texte);
  if (!/^[a-zA-Z]+(\.[a-zA-Z0-9]+)+$/.test(cle) || !t.has(cle as never)) return texte;
  return t(cle as never, valeurs as never);
}
