import type { BadgeProps } from "@/components/ui/badge";
import type { TraducteurLibre } from "@/i18n/cles";

import type {
  CombinaisonCC,
  JeuParametresVue,
  ModeMoyenne,
  ModeRattrapage,
  OperateurComparaison,
  OperateurLogique,
  PorteeParametres,
  ReglagesParametres,
  ReglePassageVue,
  StatutVersion,
  TraitementAbsence,
  VariableRegle,
} from "./types";

/**
 * Libellés et textes de M4. Rien n'y est calculé : la lecture en clair et les contrôles
 * reprennent la saisie telle quelle (SPEC.md § 3.1) ; l'API refait tous les contrôles.
 */

type Variante = NonNullable<BadgeProps["variant"]>;

// --- Statuts ---

export type FiltreStatut = "TOUS" | StatutVersion;

/** Une règle est féminine, un jeu masculin (maquettes). */
export const STATUT_REGLE: Record<
  StatutVersion,
  { libelle: string; pluriel: string; variante: Variante }
> = {
  BROUILLON: {
    libelle: "regles.libelles.statutsRegle.BROUILLON",
    pluriel: "regles.libelles.statutsRegleP.BROUILLON",
    variante: "neutral",
  },
  ACTIVE: {
    libelle: "regles.libelles.statutsRegle.ACTIVE",
    pluriel: "regles.libelles.statutsRegleP.ACTIVE",
    variante: "green",
  },
  ARCHIVEE: {
    libelle: "regles.libelles.statutsRegle.ARCHIVEE",
    pluriel: "regles.libelles.statutsRegleP.ARCHIVEE",
    variante: "orange",
  },
};

export const STATUT_JEU: Record<
  StatutVersion,
  { libelle: string; pluriel: string; variante: Variante }
> = {
  BROUILLON: {
    libelle: "regles.libelles.statutsJeu.BROUILLON",
    pluriel: "regles.libelles.statutsJeuP.BROUILLON",
    variante: "neutral",
  },
  ACTIVE: {
    libelle: "regles.libelles.statutsJeu.ACTIVE",
    pluriel: "regles.libelles.statutsJeuP.ACTIVE",
    variante: "green",
  },
  ARCHIVEE: {
    libelle: "regles.libelles.statutsJeu.ARCHIVEE",
    pluriel: "regles.libelles.statutsJeuP.ARCHIVEE",
    variante: "orange",
  },
};

/** Libellé de l'action d'une ligne de liste. */
export function actionVersion(
  version: { statut: StatutVersion; modifiable: boolean },
  peutGerer: boolean,
): string {
  if (!peutGerer || version.statut === "ARCHIVEE") return "regles.libelles.actions.voir";
  return version.statut === "BROUILLON"
    ? "regles.libelles.actions.reprendre"
    : "regles.libelles.actions.modifier";
}

export function compterParStatut(
  versions: readonly { statut: StatutVersion }[],
): Record<FiltreStatut, number> {
  const nombres: Record<FiltreStatut, number> = { TOUS: 0, BROUILLON: 0, ACTIVE: 0, ARCHIVEE: 0 };
  for (const v of versions) {
    nombres.TOUS += 1;
    nombres[v.statut] += 1;
  }
  return nombres;
}

// --- Nombres ---

/** Traduit une clé de `regles.libelles` (décision 0019). */
function lib(t: TraducteurLibre, cle: string, valeurs?: Record<string, string | number>): string {
  return t(`regles.libelles.${cle}` as never, valeurs as never);
}

/**
 * 12.5 → « 12,5 » (« 12.5 » en anglais) ; une saisie « 12.5 » ou « 12,5 » est rendue de la même
 * façon, une saisie qui n'est pas un nombre telle quelle.
 */
export function formaterNombre(t: TraducteurLibre, valeur: number | string): string {
  if (typeof valeur === "number") return lib(t, "nombre", { n: valeur });
  const saisie = valeur.trim();
  const n = Number(saisie.replace(",", "."));
  return saisie !== "" && Number.isFinite(n) ? lib(t, "nombre", { n }) : saisie;
}

/** 10 → « 10 / 20 ». */
export function formaterSur20(t: TraducteurLibre, note: number): string {
  return lib(t, "sur20", { n: note });
}

// --- Règles : variables et opérateurs ---

export const VARIABLE: Record<VariableRegle, { libelle: string; texte: string }> = {
  CREDITS_ANNUELS: {
    libelle: "regles.libelles.variables.CREDITS_ANNUELS.libelle",
    texte: "regles.libelles.variables.CREDITS_ANNUELS.texte",
  },
  CREDITS_CUMULES: {
    libelle: "regles.libelles.variables.CREDITS_CUMULES.libelle",
    texte: "regles.libelles.variables.CREDITS_CUMULES.texte",
  },
  DETTE_NIVEAU: {
    libelle: "regles.libelles.variables.DETTE_NIVEAU.libelle",
    texte: "regles.libelles.variables.DETTE_NIVEAU.texte",
  },
  UE_VALIDEE: {
    libelle: "regles.libelles.variables.UE_VALIDEE.libelle",
    texte: "regles.libelles.variables.UE_VALIDEE.texte",
  },
  MOYENNE_ANNUELLE: {
    libelle: "regles.libelles.variables.MOYENNE_ANNUELLE.libelle",
    texte: "regles.libelles.variables.MOYENNE_ANNUELLE.texte",
  },
};

export const OPERATEUR: Record<OperateurComparaison, { symbole: string; libelle: string }> = {
  SUP_EGAL: { symbole: "≥", libelle: "regles.libelles.operateurs.SUP_EGAL" },
  SUP: { symbole: ">", libelle: "regles.libelles.operateurs.SUP" },
  INF_EGAL: { symbole: "≤", libelle: "regles.libelles.operateurs.INF_EGAL" },
  INF: { symbole: "<", libelle: "regles.libelles.operateurs.INF" },
  EGAL: { symbole: "=", libelle: "regles.libelles.operateurs.EGAL" },
  DIFFERENT: { symbole: "≠", libelle: "regles.libelles.operateurs.DIFFERENT" },
};

export const COMBINAISON: Record<OperateurLogique, string> = {
  ET: "regles.libelles.combinaison.ET",
  OU: "regles.libelles.combinaison.OU",
};

/** Ce qu'il faut pour écrire une condition en clair : la saisie et les libellés choisis. */
export type ConditionLisible = {
  variable: VariableRegle | "";
  operateur: OperateurComparaison | "";
  valeur: string | number;
  derogeable: boolean;
  seuilLimite: string | number | null;
  /** Libellé du niveau visé (DETTE_NIVEAU). */
  niveau?: string;
  /** Code de l'UE exigée (UE_VALIDEE). */
  ue?: string;
};

const MANQUANT = "…";

function vide(valeur: string | number | null): boolean {
  return valeur === null || (typeof valeur === "string" && valeur.trim() === "");
}

/** Variable, opérateur et valeur : « crédits annuels ≥ 45 », « UE GL301 validée ». */
function comparaison(t: TraducteurLibre, c: ConditionLisible): string {
  if (c.variable === "UE_VALIDEE") {
    const ue = c.ue ?? MANQUANT;
    if (vide(c.valeur)) return lib(t, "ueValideeQ", { ue });
    const validee = Number(c.valeur) === 1;
    const attendue = c.operateur === "DIFFERENT" ? !validee : validee;
    return lib(t, attendue ? "ueValidee" : "ueNonValidee", { ue });
  }
  const variable =
    c.variable === ""
      ? MANQUANT
      : c.variable === "DETTE_NIVEAU"
        ? lib(t, "detteSur", { niveau: c.niveau ?? MANQUANT })
        : lib(t, `variables.${c.variable}.texte`);
  const operateur = c.operateur === "" ? MANQUANT : OPERATEUR[c.operateur].symbole;
  const valeur = vide(c.valeur) ? MANQUANT : formaterNombre(t, c.valeur);
  const unite = c.variable === "MOYENNE_ANNUELLE" && !vide(c.valeur) ? " / 20" : "";
  return `${variable} ${operateur} ${valeur}${unite}`;
}

/**
 * Une condition en clair. Forme courte (liste) : « crédits annuels ≥ 45 (dér. 42) » ; forme
 * longue (éditeur) : « … (dérogeable jusqu'à 42) ».
 */
export function texteCondition(t: TraducteurLibre, c: ConditionLisible, court = false): string {
  const texte = comparaison(t, c);
  if (!c.derogeable) return texte;
  if (vide(c.seuilLimite)) return lib(t, court ? "derCourt" : "derSansSeuil", { texte });
  const seuil = formaterNombre(t, c.seuilLimite!);
  return lib(t, court ? "derCourtSeuil" : "derSeuil", { texte, seuil });
}

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Conditions d'une règle de la liste : « Crédits annuels ≥ 45 (dér. 42) ET dette sur Ing 1 = 0 ». */
export function resumeConditions(t: TraducteurLibre, regle: ReglePassageVue): string {
  const conditions = [...regle.conditions].sort((a, b) => a.ordre - b.ordre);
  return majuscule(
    conditions
      .map((c) =>
        texteCondition(
          t,
          {
            ...c,
            niveau: c.niveau?.libelle,
            ue: c.ue?.code,
          },
          true,
        ),
      )
      .join(` ${lib(t, `combinaison.${regle.combinaison}`)} `),
  );
}

/** « toutes filières », « ISI », « ISI · Génie logiciel ». */
export function texteFiliere(t: TraducteurLibre, filiere?: string, specialite?: string): string {
  if (specialite) return filiere ? `${filiere} · ${specialite}` : specialite;
  return filiere ?? lib(t, "toutesFilieres");
}

/** Portée d'une règle de la liste : « Ing 1 → Ing 2 · toutes filières ». */
export function porteeRegle(t: TraducteurLibre, regle: ReglePassageVue): string {
  const arrivee = regle.niveauArrivee?.libelle ?? lib(t, "finParcours");
  return `${regle.niveau.libelle} → ${arrivee} · ${texteFiliere(t, regle.filiere?.code, regle.specialite?.libelle)}`;
}

export type LectureEnClair = {
  titre: string;
  combinaison: OperateurLogique;
  conditions: string[];
};

/**
 * Lecture en clair de l'éditeur, mise à jour en direct (SPEC.md § 3.1) : « De Ing 1 vers Ing 2
 * (toutes filières) », puis une ligne par condition, reliées par ET ou OU.
 */
export function lectureEnClair(
  t: TraducteurLibre,
  regle: {
    niveau?: string;
    /** Libellé du niveau suivant ; null : fin de parcours ; absent : niveau non choisi. */
    arrivee?: string | null;
    filiere?: string;
    specialite?: string;
    combinaison: OperateurLogique;
    conditions: readonly ConditionLisible[];
  },
): LectureEnClair {
  const portee = texteFiliere(t, regle.filiere, regle.specialite);
  const titre = !regle.niveau
    ? lib(t, "choisissezNiveauDepart")
    : regle.arrivee === null
      ? lib(t, "enFinParcours", { niveau: regle.niveau, portee })
      : lib(t, "deVers", { niveau: regle.niveau, arrivee: regle.arrivee ?? MANQUANT, portee });
  return {
    titre,
    combinaison: regle.combinaison,
    conditions: regle.conditions.map((c) => majuscule(texteCondition(t, c))),
  };
}

// --- Règles : versions et filtres ---

/** Versions d'une règle, de la plus récente à la plus ancienne. */
export function versionsDe(regles: readonly ReglePassageVue[], code: string): ReglePassageVue[] {
  return regles.filter((r) => r.code === code).sort((a, b) => b.version - a.version);
}

/** Numéro qu'aura la prochaine version d'une règle (affichage seulement : l'API le fixe). */
export function prochaineVersion(versions: readonly { version: number }[]): number {
  return Math.max(0, ...versions.map((v) => v.version)) + 1;
}

/** Règle active d'une portée (niveau, filière, spécialité), s'il y en a une. */
export function regleActiveDeLaPortee(
  regles: readonly ReglePassageVue[],
  portee: { niveauId: number; filiereId: number | null; specialiteId: number | null },
): ReglePassageVue | undefined {
  return regles.find(
    (r) =>
      r.statut === "ACTIVE" &&
      r.niveau.id === portee.niveauId &&
      (r.filiere?.id ?? null) === portee.filiereId &&
      (r.specialite?.id ?? null) === portee.specialiteId,
  );
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function filtrerRegles(
  t: TraducteurLibre,
  regles: readonly ReglePassageVue[],
  statut: FiltreStatut,
  recherche: string,
): ReglePassageVue[] {
  const cherche = normaliser(recherche.trim());
  return regles
    .filter((r) => statut === "TOUS" || r.statut === statut)
    .filter(
      (r) =>
        cherche === "" ||
        normaliser(`${r.code} ${r.libelle} ${porteeRegle(t, r)}`).includes(cherche),
    )
    .sort((a, b) => a.code.localeCompare(b.code) || b.version - a.version);
}

// --- Paramètres ---

export const PORTEE_PARAMETRES: Record<PorteeParametres, string> = {
  ECOLE: "regles.libelles.portees.ECOLE",
  CYCLE: "regles.libelles.portees.CYCLE",
  NIVEAU: "regles.libelles.portees.NIVEAU",
};

/** Libellés des maquettes CU13 ; valeurs retenues par SJI et SJM à confirmer (question 1). */
export const MODE_RATTRAPAGE: Record<ModeRattrapage, string> = {
  REMPLACE_SN: "regles.libelles.modesRattrapage.REMPLACE_SN",
  MEILLEURE_NOTE: "regles.libelles.modesRattrapage.MEILLEURE_NOTE",
};

export const MODE_MOYENNE: Record<ModeMoyenne, string> = {
  PONDEREE_PAR_CREDITS: "regles.libelles.modesMoyenne.PONDEREE_PAR_CREDITS",
  ARITHMETIQUE: "regles.libelles.modesMoyenne.ARITHMETIQUE",
};

export const COMBINAISON_CC: Record<CombinaisonCC, string> = {
  MOYENNE: "regles.libelles.combinaisonsCC.MOYENNE",
  MEILLEURE_NOTE: "regles.libelles.combinaisonsCC.MEILLEURE_NOTE",
};

export const TRAITEMENT_ABSENCE: Record<TraitementAbsence, string> = {
  ZERO: "regles.libelles.absences.ZERO",
  NON_EVALUE: "regles.libelles.absences.NON_EVALUE",
};

/** « École (par défaut) », « Cycle Ingénieur », « Ing 5 ». */
export function porteeJeu(
  t: TraducteurLibre,
  jeu: Pick<JeuParametresVue, "portee" | "cycle" | "niveau">,
): string {
  if (jeu.portee === "CYCLE") return jeu.cycle?.libelle ?? lib(t, "cycle");
  if (jeu.portee === "NIVEAU") return jeu.niveau?.libelle ?? lib(t, "niveau");
  return lib(t, "ecoleDefaut");
}

/** « Ing 1, Ing 2 » ; « — » si le jeu ne s'applique à aucun niveau. */
export function niveauxAppliques(jeu: Pick<JeuParametresVue, "niveauxAppliques">): string {
  return jeu.niveauxAppliques.length === 0
    ? "—"
    : jeu.niveauxAppliques.map((n) => n.libelle).join(", ");
}

function memePortee(a: JeuParametresVue, b: JeuParametresVue): boolean {
  return (
    a.annee.id === b.annee.id &&
    a.portee === b.portee &&
    (a.cycle?.id ?? null) === (b.cycle?.id ?? null) &&
    (a.niveau?.id ?? null) === (b.niveau?.id ?? null)
  );
}

/** Versions d'un jeu (même année, même portée), de la plus récente à la plus ancienne. */
export function versionsDuJeu(
  jeux: readonly JeuParametresVue[],
  jeu: JeuParametresVue,
): JeuParametresVue[] {
  return jeux.filter((j) => memePortee(j, jeu)).sort((a, b) => b.version - a.version);
}

type Reglage = {
  champ: keyof ReglagesParametres;
  texte: (t: TraducteurLibre, v: never) => string;
};

const nombre = (t: TraducteurLibre, v: number) => formaterNombre(t, v);
const ouiNon = (t: TraducteurLibre, v: boolean) => lib(t, v ? "oui" : "non");
const parCle =
  (table: Record<string, string>) =>
  (t: TraducteurLibre, v: string): string =>
    t(table[v] as never);

const REGLAGES: Reglage[] = [
  { champ: "creditsAnnee", texte: nombre },
  { champ: "noteValidation", texte: nombre },
  { champ: "noteEliminatoire", texte: nombre },
  { champ: "capitalisationEC", texte: ouiNon },
  { champ: "modeRattrapage", texte: parCle(MODE_RATTRAPAGE) },
  { champ: "modeMoyenne", texte: parCle(MODE_MOYENNE) },
  { champ: "combinaisonCC", texte: parCle(COMBINAISON_CC) },
  { champ: "traitementAbsence", texte: parCle(TRAITEMENT_ABSENCE) },
  { champ: "delaiReclamationJours", texte: (t, v: number) => lib(t, "jours", { n: v }) },
  { champ: "historiqueAnnees", texte: (t, v: number) => lib(t, "ans", { n: v }) },
  { champ: "presumerCreditsAnterieurs", texte: ouiNon },
  { champ: "presumerTroncCommun", texte: ouiNon },
];

/** Ce qui change d'une version à la suivante : « Note éliminatoire 6 → 7 ». */
export function differences(
  t: TraducteurLibre,
  avant: ReglagesParametres,
  apres: ReglagesParametres,
): string[] {
  return REGLAGES.filter((r) => avant[r.champ] !== apres[r.champ]).map((r) =>
    lib(t, "difference", {
      libelle: lib(t, `reglages.${r.champ}`),
      avant: r.texte(t, avant[r.champ] as never),
      apres: r.texte(t, apres[r.champ] as never),
    }),
  );
}

export function filtrerJeux(
  t: TraducteurLibre,
  jeux: readonly JeuParametresVue[],
  statut: FiltreStatut,
  recherche: string,
): JeuParametresVue[] {
  const cherche = normaliser(recherche.trim());
  const rang: Record<PorteeParametres, number> = { NIVEAU: 0, CYCLE: 1, ECOLE: 2 };
  return jeux
    .filter((j) => statut === "TOUS" || j.statut === statut)
    .filter(
      (j) => cherche === "" || normaliser(`${porteeJeu(t, j)} v${j.version}`).includes(cherche),
    )
    .sort(
      (a, b) =>
        rang[a.portee] - rang[b.portee] ||
        porteeJeu(t, a).localeCompare(porteeJeu(t, b)) ||
        b.version - a.version,
    );
}
