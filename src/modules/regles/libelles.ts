import type { BadgeProps } from "@/components/ui/badge";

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
  BROUILLON: { libelle: "Brouillon", pluriel: "Brouillons", variante: "neutral" },
  ACTIVE: { libelle: "Active", pluriel: "Actives", variante: "green" },
  ARCHIVEE: { libelle: "Archivée", pluriel: "Archivées", variante: "orange" },
};

export const STATUT_JEU: Record<
  StatutVersion,
  { libelle: string; pluriel: string; variante: Variante }
> = {
  BROUILLON: { libelle: "Brouillon", pluriel: "Brouillons", variante: "neutral" },
  ACTIVE: { libelle: "Actif", pluriel: "Actifs", variante: "green" },
  ARCHIVEE: { libelle: "Remplacé", pluriel: "Remplacés", variante: "orange" },
};

/** Libellé de l'action d'une ligne de liste. */
export function actionVersion(
  version: { statut: StatutVersion; modifiable: boolean },
  peutGerer: boolean,
): string {
  if (!peutGerer || version.statut === "ARCHIVEE") return "Voir";
  return version.statut === "BROUILLON" ? "Reprendre" : "Modifier";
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

const FORMAT_NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** 12.5 → « 12,5 » ; une saisie « 12.5 » ou « 12,5 » est rendue de la même façon. */
export function formaterNombre(valeur: number | string): string {
  if (typeof valeur === "number") return FORMAT_NOMBRE.format(valeur);
  const saisie = valeur.trim();
  const n = Number(saisie.replace(",", "."));
  return saisie !== "" && Number.isFinite(n) ? FORMAT_NOMBRE.format(n) : saisie;
}

/** 10 → « 10 / 20 ». */
export function formaterSur20(note: number): string {
  return `${formaterNombre(note)} / 20`;
}

export function pluriel(n: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${formaterNombre(n)} ${n > 1 ? plurielForme : singulier}`;
}

// --- Règles : variables et opérateurs ---

export const VARIABLE: Record<VariableRegle, { libelle: string; texte: string }> = {
  CREDITS_ANNUELS: { libelle: "Crédits annuels", texte: "crédits annuels" },
  CREDITS_CUMULES: { libelle: "Crédits cumulés", texte: "crédits cumulés" },
  DETTE_NIVEAU: { libelle: "Dette sur un niveau", texte: "dette" },
  UE_VALIDEE: { libelle: "UE validée", texte: "UE" },
  MOYENNE_ANNUELLE: { libelle: "Moyenne annuelle", texte: "moyenne annuelle" },
};

export const OPERATEUR: Record<OperateurComparaison, { symbole: string; libelle: string }> = {
  SUP_EGAL: { symbole: "≥", libelle: "≥ supérieur ou égal" },
  SUP: { symbole: ">", libelle: "> supérieur" },
  INF_EGAL: { symbole: "≤", libelle: "≤ inférieur ou égal" },
  INF: { symbole: "<", libelle: "< inférieur" },
  EGAL: { symbole: "=", libelle: "= égal" },
  DIFFERENT: { symbole: "≠", libelle: "≠ différent" },
};

export const COMBINAISON: Record<OperateurLogique, string> = { ET: "ET", OU: "OU" };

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
function comparaison(c: ConditionLisible): string {
  if (c.variable === "UE_VALIDEE") {
    const ue = `UE ${c.ue ?? MANQUANT}`;
    if (vide(c.valeur)) return `${ue} validée ?`;
    const validee = Number(c.valeur) === 1;
    const attendue = c.operateur === "DIFFERENT" ? !validee : validee;
    return `${ue} ${attendue ? "validée" : "non validée"}`;
  }
  const variable =
    c.variable === ""
      ? MANQUANT
      : c.variable === "DETTE_NIVEAU"
        ? `dette sur ${c.niveau ?? MANQUANT}`
        : VARIABLE[c.variable].texte;
  const operateur = c.operateur === "" ? MANQUANT : OPERATEUR[c.operateur].symbole;
  const valeur = vide(c.valeur) ? MANQUANT : formaterNombre(c.valeur);
  const unite = c.variable === "MOYENNE_ANNUELLE" && !vide(c.valeur) ? " / 20" : "";
  return `${variable} ${operateur} ${valeur}${unite}`;
}

/**
 * Une condition en clair. Forme courte (liste) : « crédits annuels ≥ 45 (dér. 42) » ; forme
 * longue (éditeur) : « … (dérogeable jusqu'à 42) ».
 */
export function texteCondition(c: ConditionLisible, court = false): string {
  const texte = comparaison(c);
  if (!c.derogeable) return texte;
  if (vide(c.seuilLimite)) {
    return court ? `${texte} (dér.)` : `${texte} (dérogeable, sans seuil limite : aucune marge)`;
  }
  const seuil = formaterNombre(c.seuilLimite!);
  return court ? `${texte} (dér. ${seuil})` : `${texte} (dérogeable jusqu’à ${seuil})`;
}

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Conditions d'une règle de la liste : « Crédits annuels ≥ 45 (dér. 42) ET dette sur Ing 1 = 0 ». */
export function resumeConditions(regle: ReglePassageVue): string {
  const conditions = [...regle.conditions].sort((a, b) => a.ordre - b.ordre);
  return majuscule(
    conditions
      .map((c) =>
        texteCondition(
          {
            ...c,
            niveau: c.niveau?.libelle,
            ue: c.ue?.code,
          },
          true,
        ),
      )
      .join(` ${regle.combinaison} `),
  );
}

/** « toutes filières », « ISI », « ISI · Génie logiciel ». */
export function texteFiliere(filiere?: string, specialite?: string): string {
  if (specialite) return filiere ? `${filiere} · ${specialite}` : specialite;
  return filiere ?? "toutes filières";
}

/** Portée d'une règle de la liste : « Ing 1 → Ing 2 · toutes filières ». */
export function porteeRegle(regle: ReglePassageVue): string {
  const arrivee = regle.niveauArrivee?.libelle ?? "fin de parcours";
  return `${regle.niveau.libelle} → ${arrivee} · ${texteFiliere(regle.filiere?.code, regle.specialite?.libelle)}`;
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
export function lectureEnClair(regle: {
  niveau?: string;
  /** Libellé du niveau suivant ; null : fin de parcours ; absent : niveau non choisi. */
  arrivee?: string | null;
  filiere?: string;
  specialite?: string;
  combinaison: OperateurLogique;
  conditions: readonly ConditionLisible[];
}): LectureEnClair {
  const portee = texteFiliere(regle.filiere, regle.specialite);
  const titre = !regle.niveau
    ? "Choisissez le niveau de départ."
    : regle.arrivee === null
      ? `En fin de parcours, après ${regle.niveau} (${portee})`
      : `De ${regle.niveau} vers ${regle.arrivee ?? MANQUANT} (${portee})`;
  return {
    titre,
    combinaison: regle.combinaison,
    conditions: regle.conditions.map((c) => majuscule(texteCondition(c))),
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
  regles: readonly ReglePassageVue[],
  statut: FiltreStatut,
  recherche: string,
): ReglePassageVue[] {
  const cherche = normaliser(recherche.trim());
  return regles
    .filter((r) => statut === "TOUS" || r.statut === statut)
    .filter(
      (r) =>
        cherche === "" || normaliser(`${r.code} ${r.libelle} ${porteeRegle(r)}`).includes(cherche),
    )
    .sort((a, b) => a.code.localeCompare(b.code) || b.version - a.version);
}

// --- Paramètres ---

export const PORTEE_PARAMETRES: Record<PorteeParametres, string> = {
  ECOLE: "École entière",
  CYCLE: "Un cycle",
  NIVEAU: "Un niveau",
};

/** Libellés des maquettes CU13 ; valeurs retenues par SJI et SJM à confirmer (question 1). */
export const MODE_RATTRAPAGE: Record<ModeRattrapage, string> = {
  REMPLACE_SN: "Remplace la session normale",
  MEILLEURE_NOTE: "Meilleure des deux notes",
};

export const MODE_MOYENNE: Record<ModeMoyenne, string> = {
  PONDEREE_PAR_CREDITS: "Pondérée par les crédits",
  ARITHMETIQUE: "Arithmétique",
};

export const COMBINAISON_CC: Record<CombinaisonCC, string> = {
  MOYENNE: "Moyenne des CC",
  MEILLEURE_NOTE: "Meilleure note de CC",
};

export const TRAITEMENT_ABSENCE: Record<TraitementAbsence, string> = {
  ZERO: "Absence = 0",
  NON_EVALUE: "Non évalué",
};

/** « École (par défaut) », « Cycle Ingénieur », « Ing 5 ». */
export function porteeJeu(jeu: Pick<JeuParametresVue, "portee" | "cycle" | "niveau">): string {
  if (jeu.portee === "CYCLE") return jeu.cycle?.libelle ?? "Cycle";
  if (jeu.portee === "NIVEAU") return jeu.niveau?.libelle ?? "Niveau";
  return "École (par défaut)";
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

const REGLAGES: {
  champ: keyof ReglagesParametres;
  libelle: string;
  texte: (v: never) => string;
}[] = [
  {
    champ: "creditsAnnee",
    libelle: "Crédits d’une année",
    texte: (v: number) => formaterNombre(v),
  },
  {
    champ: "noteValidation",
    libelle: "Note de validation",
    texte: (v: number) => formaterNombre(v),
  },
  {
    champ: "noteEliminatoire",
    libelle: "Note éliminatoire",
    texte: (v: number) => formaterNombre(v),
  },
  {
    champ: "capitalisationEC",
    libelle: "Capitalisation des EC",
    texte: (v: boolean) => (v ? "oui" : "non"),
  },
  {
    champ: "modeRattrapage",
    libelle: "Mode de rattrapage",
    texte: (v: ModeRattrapage) => MODE_RATTRAPAGE[v],
  },
  { champ: "modeMoyenne", libelle: "Mode de moyenne", texte: (v: ModeMoyenne) => MODE_MOYENNE[v] },
  {
    champ: "combinaisonCC",
    libelle: "Combinaison des CC",
    texte: (v: CombinaisonCC) => COMBINAISON_CC[v],
  },
  {
    champ: "traitementAbsence",
    libelle: "Absences",
    texte: (v: TraitementAbsence) => TRAITEMENT_ABSENCE[v],
  },
  {
    champ: "delaiReclamationJours",
    libelle: "Délai de réclamation",
    texte: (v: number) => pluriel(v, "jour"),
  },
  {
    champ: "historiqueAnnees",
    libelle: "Profondeur de l’historique",
    texte: (v: number) => pluriel(v, "an"),
  },
  {
    champ: "presumerCreditsAnterieurs",
    libelle: "Crédits réputés acquis",
    texte: (v: boolean) => (v ? "oui" : "non"),
  },
  {
    champ: "presumerTroncCommun",
    libelle: "Tronc commun réputé acquis",
    texte: (v: boolean) => (v ? "oui" : "non"),
  },
];

/** Ce qui change d'une version à la suivante : « Note éliminatoire 6 → 7 ». */
export function differences(avant: ReglagesParametres, apres: ReglagesParametres): string[] {
  return REGLAGES.filter((r) => avant[r.champ] !== apres[r.champ]).map(
    (r) => `${r.libelle} ${r.texte(avant[r.champ] as never)} → ${r.texte(apres[r.champ] as never)}`,
  );
}

export function filtrerJeux(
  jeux: readonly JeuParametresVue[],
  statut: FiltreStatut,
  recherche: string,
): JeuParametresVue[] {
  const cherche = normaliser(recherche.trim());
  const rang: Record<PorteeParametres, number> = { NIVEAU: 0, CYCLE: 1, ECOLE: 2 };
  return jeux
    .filter((j) => statut === "TOUS" || j.statut === statut)
    .filter((j) => cherche === "" || normaliser(`${porteeJeu(j)} v${j.version}`).includes(cherche))
    .sort(
      (a, b) =>
        rang[a.portee] - rang[b.portee] ||
        porteeJeu(a).localeCompare(porteeJeu(b)) ||
        b.version - a.version,
    );
}
