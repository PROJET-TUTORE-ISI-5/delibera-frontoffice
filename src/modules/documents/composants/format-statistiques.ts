/** Formats partagés des onglets de l'écran Statistiques. */

export const NOMBRE = new Intl.NumberFormat("fr-FR");

const POURCENT = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const DECIMAL = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** « 58,4 % », ou « — » sans valeur. */
export const pourcent = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${POURCENT.format(v)} %`;

/** « 45 », « 42,5 », ou « — » sans valeur. */
export const decimal = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : DECIMAL.format(v);
