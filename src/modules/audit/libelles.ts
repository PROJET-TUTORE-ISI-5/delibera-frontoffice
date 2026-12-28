import type { TraducteurLibre } from "@/i18n/cles";
import type { Formatage } from "@/lib/format";

import type { FiltresJournal } from "./filtres";
import type { ActionVue, CategorieAction, EntreeAudit, ValeurJson } from "./types";

/**
 * Affichage du journal (SPEC.md § 3). Les libellés des actions viennent de l'API ; le client ne
 * fixe que la couleur de chaque catégorie, imposée par le SPEC.
 */

/** Badge : SECURITE rouge, NOTE orange, DELIBERATION bleu, AUTRE gris. */
export const VARIANTE_CATEGORIE: Record<CategorieAction, "red" | "orange" | "blue" | "neutral"> = {
  SECURITE: "red",
  NOTE: "orange",
  DELIBERATION: "blue",
  AUTRE: "neutral",
};

/** Point de la chronologie, mêmes couleurs que le badge. */
export const TON_CATEGORIE: Record<CategorieAction, "danger" | "warning" | "brand" | "neutral"> = {
  SECURITE: "danger",
  NOTE: "warning",
  DELIBERATION: "brand",
  AUTRE: "neutral",
};

/** Jour d'un instant dans le fuseau de l'école, « AAAA-MM-JJ » (clé de regroupement). */
function cleJour(iso: string, fuseau: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuseau }).format(new Date(iso));
}

/** « jeudi 10 juillet 2026 » dans le fuseau de l'école. */
export function libelleJour(iso: string, fuseau: string, langue = "fr"): string {
  return new Intl.DateTimeFormat(langue, {
    timeZone: fuseau,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

/** « 09:30 » dans le fuseau de l'école. */
export function heure(iso: string, fuseau: string, langue = "fr"): string {
  return new Intl.DateTimeFormat(langue, {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export type JourJournal = { cle: string; libelle: string; entrees: EntreeAudit[] };

/** Vue Chronologie : entrées groupées par jour de l'école, dans l'ordre reçu. */
export function grouperParJour(
  entrees: EntreeAudit[],
  fuseau: string,
  langue = "fr",
): JourJournal[] {
  const jours: JourJournal[] = [];
  for (const entree of entrees) {
    const cle = cleJour(entree.dateAction, fuseau);
    const dernier = jours.at(-1);
    if (dernier?.cle === cle) dernier.entrees.push(entree);
    else
      jours.push({
        cle,
        libelle: libelleJour(entree.dateAction, fuseau, langue),
        entrees: [entree],
      });
  }
  return jours;
}

/** « 1 entrée », « 3 entrées ». */
export function nombreEntrees(t: TraducteurLibre, n: number): string {
  return t("audit.libelles.entrees" as never, { n } as never);
}

/** Valeur enregistrée, lisible : texte tel quel, objet ou liste en JSON, absence en tiret. */
export function formaterValeur(valeur: ValeurJson | undefined): string {
  if (valeur === undefined || valeur === null) return "—";
  if (typeof valeur === "string") return valeur;
  if (typeof valeur === "number" || typeof valeur === "boolean") return String(valeur);
  return JSON.stringify(valeur);
}

export type LigneValeur = { champ: string; avant: string; apres: string; change: boolean };

function estObjet(valeur: ValeurJson | undefined): valeur is { [champ: string]: ValeurJson } {
  return typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);
}

/**
 * Valeurs avant et après, champ par champ (SPEC.md § 3) : chaque champ présent d'un côté ou de
 * l'autre, dans l'ordre de l'état avant puis des champs ajoutés. Une valeur qui n'est pas un objet
 * donne une seule ligne « Valeur ».
 */
export function comparerValeurs(avant: ValeurJson, apres: ValeurJson): LigneValeur[] {
  if ((avant === null || estObjet(avant)) && (apres === null || estObjet(apres))) {
    const a = avant ?? {};
    const b = apres ?? {};
    const champs = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    return champs.map((champ) => {
      const gauche = formaterValeur(a[champ]);
      const droite = formaterValeur(b[champ]);
      return { champ, avant: gauche, apres: droite, change: gauche !== droite };
    });
  }
  const gauche = formaterValeur(avant);
  const droite = formaterValeur(apres);
  return [
    { champ: "audit.libelles.valeur", avant: gauche, apres: droite, change: gauche !== droite },
  ];
}

export type FiltreActif = { id: keyof FiltresJournal | "periode" | "objet"; label: string };

/**
 * Filtres posés, pour les étiquettes retirables. `auteurs` donne le nom d'un auteur connu de la
 * page ; sinon son numéro. Étiquettes dans la langue de `t` (décision 0019).
 */
export function filtresActifs(
  t: TraducteurLibre,
  f: Pick<Formatage, "formaterDate">,
  filtres: FiltresJournal,
  actions: ActionVue[],
  auteurs: ReadonlyMap<number, string>,
  fuseau: string,
): FiltreActif[] {
  const actifs: FiltreActif[] = [];
  const l = (cle: string, valeurs: Record<string, string | number>) =>
    t(`audit.libelles.${cle}` as never, valeurs as never);
  const jourLisible = (j: string) => f.formaterDate(`${j}T12:00:00Z`, fuseau);
  if (filtres.du && filtres.au) {
    actifs.push({
      id: "periode",
      label: l("periode", { du: jourLisible(filtres.du), au: jourLisible(filtres.au) }),
    });
  } else if (filtres.du) {
    actifs.push({ id: "du", label: l("depuis", { du: jourLisible(filtres.du) }) });
  } else if (filtres.au) {
    actifs.push({ id: "au", label: l("jusquA", { au: jourLisible(filtres.au) }) });
  }
  if (filtres.utilisateurId !== undefined) {
    const nom =
      auteurs.get(filtres.utilisateurId) ?? l("utilisateurN", { id: filtres.utilisateurId });
    actifs.push({ id: "utilisateurId", label: l("auteur", { nom }) });
  }
  if (filtres.action) {
    const action = actions.find((a) => a.code === filtres.action);
    actifs.push({
      id: "action",
      label: l("action", { action: action?.libelle ?? filtres.action }),
    });
  }
  if (filtres.entite) {
    actifs.push({
      id: "objet",
      label:
        filtres.entiteId !== undefined
          ? l("objetN", { entite: filtres.entite, id: filtres.entiteId })
          : l("objet", { entite: filtres.entite }),
    });
  }
  if (filtres.deliberationId !== undefined) {
    actifs.push({
      id: "deliberationId",
      label: l("deliberationN", { id: filtres.deliberationId }),
    });
  }
  if (filtres.texte) actifs.push({ id: "texte", label: l("texte", { texte: filtres.texte }) });
  return actifs;
}

/** Filtres sans celui retiré (« période » et « objet » retirent leurs deux champs). */
export function retirerFiltre(filtres: FiltresJournal, id: FiltreActif["id"]): FiltresJournal {
  const reste = { ...filtres };
  if (id === "periode") {
    delete reste.du;
    delete reste.au;
  } else if (id === "objet") {
    delete reste.entite;
    delete reste.entiteId;
  } else {
    delete reste[id];
  }
  return reste;
}
