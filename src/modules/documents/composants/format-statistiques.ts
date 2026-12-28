import { useLocale } from "next-intl";

/** Formats partagés des onglets de l'écran Statistiques, dans la langue de l'interface (0019). */
export function formatsStatistiques(langue = "fr") {
  const NOMBRE = new Intl.NumberFormat(langue);
  const POURCENT = new Intl.NumberFormat(langue, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const DECIMAL = new Intl.NumberFormat(langue, { maximumFractionDigits: 1 });
  // Le français sépare le signe % par une espace ; l’anglais le colle.
  const signe = langue === "fr" ? " %" : "%";
  return {
    NOMBRE,
    /** « 58,4 % » (« 58.4% »), ou « — » sans valeur. */
    pourcent: (v: number | null | undefined) =>
      v === null || v === undefined ? "—" : `${POURCENT.format(v)}${signe}`,
    /** « 41,5 » (« 41.5 »), ou « — » sans valeur. */
    decimal: (v: number | null | undefined) =>
      v === null || v === undefined ? "—" : DECIMAL.format(v),
  };
}

export type FormatsStatistiques = ReturnType<typeof formatsStatistiques>;

export function useFormatsStatistiques(): FormatsStatistiques {
  return formatsStatistiques(useLocale());
}
