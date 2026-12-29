import { cleMessage, type TraducteurLibre } from "@/i18n/cles";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import type {
  ComptesEcole,
  Ecole,
  Historique,
  StatutCompte,
  StatutEcole,
  UtilisationEcole,
  UtilisationPlateforme,
} from "./types";

/** Libellés et mise en forme de la console (CU15). Aucune règle métier. */

export const STATUT_ECOLE: Record<
  StatutEcole,
  { libelle: string; variante: "success-soft" | "danger-soft" }
> = {
  ACTIVE: { libelle: "ecoles.libelles.statuts.ACTIVE", variante: "success-soft" },
  SUSPENDUE: { libelle: "ecoles.libelles.statuts.SUSPENDUE", variante: "danger-soft" },
};

export type FiltreStatut = "TOUTES" | StatutEcole;

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Filtre « toutes / actives / suspendues » et recherche par code, sigle ou nom (sans casse ni
 * accents). L'API ne filtre pas : la console charge toutes les écoles, quelques dizaines au plus.
 */
export function filtrerEcoles(
  ecoles: readonly Ecole[],
  statut: FiltreStatut,
  recherche: string,
): Ecole[] {
  const terme = sansAccents(recherche.trim());
  return ecoles.filter(
    (e) =>
      (statut === "TOUTES" || e.statut === statut) &&
      (terme === "" || sansAccents(`${e.code} ${e.sigle} ${e.nom}`).includes(terme)),
  );
}

export function compterParStatut(ecoles: readonly Ecole[]): Record<FiltreStatut, number> {
  return {
    TOUTES: ecoles.length,
    ACTIVE: ecoles.filter((e) => e.statut === "ACTIVE").length,
    SUSPENDUE: ecoles.filter((e) => e.statut === "SUSPENDUE").length,
  };
}

/** Détail de la colonne « Comptes » : « 3 actifs, 1 en attente d'activation, 0 désactivé ». */
export function detailComptes(c: ComptesEcole): string {
  return cleMessage("ecoles.libelles.detailComptes", {
    actifs: c.actifs,
    attente: c.enAttenteActivation,
    desactives: c.desactives,
  });
}

/** État du compte de l'administrateur initial (fiche). */
export const STATUT_COMPTE: Record<StatutCompte, string> = {
  ACTIF: "ecoles.libelles.comptes.ACTIF",
  EN_ATTENTE_ACTIVATION: "ecoles.libelles.comptes.EN_ATTENTE_ACTIVATION",
  INVITATION_ENVOYEE: "ecoles.libelles.comptes.INVITATION_ENVOYEE",
  VERROUILLE: "ecoles.libelles.comptes.VERROUILLE",
  DESACTIVE: "ecoles.libelles.comptes.DESACTIVE",
};

type Ton = "neutral" | "brand" | "success" | "warning" | "danger";

const ACTIONS_ECOLE: Record<string, { libelle: string; ton: Ton }> = {
  ECOLE_CREEE: { libelle: "ecoles.libelles.actions.ECOLE_CREEE", ton: "brand" },
  ECOLE_MODIFIEE: { libelle: "ecoles.libelles.actions.ECOLE_MODIFIEE", ton: "neutral" },
  ECOLE_SUSPENDUE: { libelle: "ecoles.libelles.actions.ECOLE_SUSPENDUE", ton: "warning" },
  ECOLE_REACTIVEE: { libelle: "ecoles.libelles.actions.ECOLE_REACTIVEE", ton: "success" },
  ECOLE_ADMINISTRATEUR_INVITE: {
    libelle: "ecoles.libelles.actions.ECOLE_ADMINISTRATEUR_INVITE",
    ton: "brand",
  },
  ECOLE_ADMINISTRATEUR_REMPLACE: {
    libelle: "ecoles.libelles.actions.ECOLE_ADMINISTRATEUR_REMPLACE",
    ton: "warning",
  },
  ECOLE_LIEN_ADMINISTRATEUR_RENVOYE: {
    libelle: "ecoles.libelles.actions.ECOLE_LIEN_ADMINISTRATEUR_RENVOYE",
    ton: "neutral",
  },
};

/** Libellé et ton d'une action de l'historique ; une action inconnue reste lisible. */
export function actionEcole(action: string): { libelle: string; ton: Ton } {
  return ACTIONS_ECOLE[action] ?? { libelle: "ecoles.libelles.actions.autre", ton: "neutral" };
}

/** Suspension en cours : la plus récente (l'historique va de la plus récente à la plus ancienne). */
export function derniereSuspension(historique: readonly Historique[]): Historique | undefined {
  return historique.find((h) => h.action === "ECOLE_SUSPENDUE");
}

/** Premier jour d'un mois AAAA-MM, à midi UTC : le même mois dans tous les fuseaux. */
function jourDuMois(mois: string): Date {
  return new Date(`${mois}-01T12:00:00Z`);
}

const formatMois = (langue: string, month: "short" | "long") =>
  new Intl.DateTimeFormat(langue, { month, timeZone: "UTC" });

/** « 2026-07 » -> « Juil. » (axe du graphique), « Jul » en anglais. */
export function moisCourt(mois: string, langue = "fr"): string {
  const libelle = formatMois(langue, "short").format(jourDuMois(mois));
  return libelle.charAt(0).toUpperCase() + libelle.slice(1);
}

/**
 * Période couverte : « février à juillet 2026 », « décembre 2025 à mai 2026 ». `t` relie les deux
 * bornes (« à », « to ») ; sans lui, en français.
 */
export function periodeMois(mois: readonly string[], langue = "fr", t?: TraducteurLibre): string {
  const premier = mois[0];
  const dernier = mois.at(-1);
  if (!premier || !dernier) return "";
  const annee = (m: string) => m.slice(0, 4);
  const long = (m: string) => formatMois(langue, "long").format(jourDuMois(m));
  if (premier === dernier) return `${long(dernier)} ${annee(dernier)}`;
  const debut =
    annee(premier) === annee(dernier) ? long(premier) : `${long(premier)} ${annee(premier)}`;
  const fin = `${long(dernier)} ${annee(dernier)}`;
  return t ? t("ecoles.libelles.periode" as never, { debut, fin } as never) : `${debut} à ${fin}`;
}

/** Volume des documents stockés : « 0 o », « 14 Ko », « 48 Mo », « 1,5 Go » (« 1.5 GB » en anglais). */
export function formaterVolume(octets: number, langue = "fr"): string {
  const unites = langue === "fr" ? ["o", "Ko", "Mo", "Go", "To"] : ["B", "KB", "MB", "GB", "TB"];
  let valeur = octets;
  let i = 0;
  while (valeur >= 1024 && i < unites.length - 1) {
    valeur /= 1024;
    i += 1;
  }
  const nombre = new Intl.NumberFormat(langue, { maximumFractionDigits: 1 });
  return `${nombre.format(valeur)} ${unites[i]}`;
}

/** Part d'une école dans le total des comptes : « 46,6 % ». */
export function part(nombre: number, total: number, langue = "fr"): string {
  if (total <= 0) return "—";
  return new Intl.NumberFormat(langue, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(nombre / total);
}

/** Chiffres du haut du tableau de bord, repris de l'API sans autre calcul que des sommes. */
export function syntheseUtilisation(u: UtilisationPlateforme) {
  const suspendues = u.ecoles.filter((e) => e.statut === "SUSPENDUE");
  const somme = (lignes: readonly UtilisationEcole[], f: (e: UtilisationEcole) => number) =>
    lignes.reduce((total, e) => total + f(e), 0);
  return {
    actives: u.ecolesParStatut.ACTIVE ?? 0,
    suspendues: u.ecolesParStatut.SUSPENDUE ?? 0,
    comptes: somme(u.ecoles, (e) => e.comptes.total),
    comptesSuspendues: somme(suspendues, (e) => e.comptes.total),
    deliberationsEnCours: somme(u.ecoles, (e) => e.deliberationsEnCours),
  };
}

/** Écoles du tableau « Comptes par école », de la plus grande à la plus petite. */
export function ecolesParComptes(u: UtilisationPlateforme): UtilisationEcole[] {
  return [...u.ecoles].sort(
    (a, b) => b.comptes.total - a.comptes.total || a.code.localeCompare(b.code),
  );
}

/** Clé d'une série du graphique : utilisable comme nom de variable CSS (--color-<clé>). */
export function cleSerie(e: Pick<UtilisationEcole, "id">): string {
  return `ecole-${e.id}`;
}

/**
 * Lignes du graphique « Connexions réussies par mois » : une ligne par mois, une colonne par
 * école (barres empilées).
 */
export function lignesConnexions(u: UtilisationPlateforme): Record<string, string | number>[] {
  return u.mois.map((mois, i) => ({
    mois: moisCourt(mois),
    ...Object.fromEntries(u.ecoles.map((e) => [cleSerie(e), e.connexionsParMois[i] ?? 0])),
  }));
}

/**
 * Fuseaux horaires IANA proposés à la création, celui par défaut de l'API en premier. L'API
 * vérifie le fuseau (FUSEAU_HORAIRE_INVALIDE).
 */
export function fuseauxHoraires(): string[] {
  const tous =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [FUSEAU_PAR_DEFAUT];
  return [FUSEAU_PAR_DEFAUT, ...tous.filter((f) => f !== FUSEAU_PAR_DEFAUT)];
}
