/**
 * Mise en forme à l'affichage (charte, cahier de conception §6.3) :
 * notes avec deux décimales (8,50 en français, 8.50 en anglais), chiffres tabulaires dans les
 * tableaux, dates stockées en UTC et affichées dans le fuseau de l'école.
 * Aucun calcul de note ne se fait dans le client : l'API renvoie des valeurs déjà arrondies.
 *
 * La mise en forme suit la langue de l'interface (décision 0019) : `creerFormatage(langue)`, ou
 * `useFormatage()` / `lireFormatage()` (src/i18n/formatage.ts). Les fonctions exportées seules
 * restent en français.
 */
import { BALISE_INTL, LANGUE_PAR_DEFAUT, type Langue } from "@/i18n/langues";

/** Fuseau par défaut tant que l'école n'est pas connue (question ouverte M2 n° 2). */
export const FUSEAU_PAR_DEFAUT = "Africa/Douala";

const VIDE = "—";

/** Les fonctions de mise en forme d'une langue. */
export type Formatage = ReturnType<typeof creerFormatage>;

function dateLisible(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function creerFormatage(langue: Langue) {
  const balise = BALISE_INTL[langue];
  const formatNote = new Intl.NumberFormat(balise, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formatEntier = new Intl.NumberFormat(balise, { maximumFractionDigits: 0 });
  const formatNombre = new Intl.NumberFormat(balise, {
    maximumFractionDigits: 2,
    useGrouping: false,
  });
  const unite = langue === "fr" ? "crédit" : "credit";

  return {
    /** 8.5 -> « 8,50 » (fr) ou « 8.50 » (en) ; null ou valeur illisible -> « — ». */
    formaterNote(note: number | string | null | undefined): string {
      if (note === null || note === undefined || note === "") return VIDE;
      const n = typeof note === "number" ? note : Number(note);
      return Number.isFinite(n) ? formatNote.format(n) : VIDE;
    },

    /** 11.5 -> « 11,5 » (fr) ou « 11.5 » (en), sans décimale imposée. */
    formaterNombre(n: number): string {
      return formatNombre.format(n);
    },

    /** 45 -> « 45 crédits » ; 1 -> « 1 crédit » (« 45 credits » en anglais). */
    formaterCredits(credits: number | null | undefined): string {
      if (credits === null || credits === undefined) return VIDE;
      return `${formatEntier.format(credits)} ${unite}${Math.abs(credits) > 1 ? "s" : ""}`;
    },

    /** Date ISO (UTC) -> « 27/11/2026 » dans le fuseau de l'école. */
    formaterDate(iso: string | null | undefined, fuseau = FUSEAU_PAR_DEFAUT): string {
      const d = dateLisible(iso);
      if (!d) return VIDE;
      return new Intl.DateTimeFormat(balise, { timeZone: fuseau, dateStyle: "short" }).format(d);
    },

    /** Date-heure ISO (UTC) -> « 27/11/2026 14:05 » dans le fuseau de l'école. */
    formaterDateHeure(iso: string | null | undefined, fuseau = FUSEAU_PAR_DEFAUT): string {
      const d = dateLisible(iso);
      if (!d) return VIDE;
      return new Intl.DateTimeFormat(balise, {
        timeZone: fuseau,
        dateStyle: "short",
        timeStyle: "short",
      })
        .format(d)
        .replace(", ", " ");
    },

    /** Date ISO -> « 1er septembre 2026 » / « 1 September 2026 » (périodes d'affectation). */
    formaterDateLongue(iso: string | null | undefined, fuseau = FUSEAU_PAR_DEFAUT): string {
      const d = dateLisible(iso);
      if (!d) return VIDE;
      const parties = new Intl.DateTimeFormat(balise, {
        timeZone: fuseau,
        day: "numeric",
        month: "long",
        year: "numeric",
      }).formatToParts(d);
      return parties
        .map((p) => (langue === "fr" && p.type === "day" && p.value === "1" ? "1er" : p.value))
        .join("");
    },
  };
}

const FRANCAIS = creerFormatage(LANGUE_PAR_DEFAUT);

export const {
  formaterNote,
  formaterCredits,
  formaterDate,
  formaterDateHeure,
  formaterDateLongue,
} = FRANCAIS;
