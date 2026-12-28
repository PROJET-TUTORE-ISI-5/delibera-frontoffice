import type { ComboboxOption } from "@/components/ui/combobox";
import { formaterDate } from "@/lib/format";

import type {
  AnneeVue,
  ClasseVue,
  FiliereVue,
  MaquetteVue,
  NatureEvaluation,
  Niveau,
  SemestreVue,
  SpecialiteVue,
  StatutAnnee,
  TransitionAnnee,
  TypeSession,
} from "./types";

/**
 * Mise en forme de la structure (cycles et niveaux) pour l'écran. Aucune règle métier : l'ordre et
 * la chaîne des niveaux suivants sont ceux que l'API renvoie ; le client ne contrôle ni les boucles
 * ni les précédents (CHAINE_NIVEAUX_EN_BOUCLE, NIVEAU_DEJA_PRECEDE).
 */

/** Niveaux d'un cycle, par numéro puis par code. */
export function niveauxDuCycle(niveaux: readonly Niveau[], cycleId: number): Niveau[] {
  return niveaux
    .filter((n) => n.cycleId === cycleId)
    .sort((a, b) => a.numero - b.numero || a.code.localeCompare(b.code));
}

export type EtapeParcours = {
  id: number;
  libelle: string;
  diplomant: boolean;
  /** Le niveau appartient à un autre cycle (L3 → M1). */
  autreCycle?: string;
};

/**
 * Parcours d'un cycle tels que les décrit la chaîne des niveaux suivants : chaque parcours part
 * d'un niveau du cycle qu'aucun niveau du cycle ne précède, et suit les niveaux suivants. Un niveau
 * suivant hors du cycle termine le parcours (il est affiché avec son cycle).
 */
export function parcoursDuCycle(niveaux: readonly Niveau[], cycleId: number): EtapeParcours[][] {
  const parId = new Map(niveaux.map((n) => [n.id, n]));
  const duCycle = niveauxDuCycle(niveaux, cycleId);
  const precedes = new Set(
    duCycle.map((n) => n.niveauSuivantId).filter((id): id is number => id !== null),
  );
  const departs = duCycle.filter((n) => !precedes.has(n.id));
  // Chaîne sans départ (boucle refusée par l'API, données incohérentes) : on part du premier.
  if (departs.length === 0 && duCycle.length > 0) departs.push(duCycle[0]!);

  return departs.map((depart) => {
    const etapes: EtapeParcours[] = [];
    const vus = new Set<number>();
    let courant: Niveau | undefined = depart;
    while (courant && !vus.has(courant.id)) {
      vus.add(courant.id);
      if (courant.cycleId !== cycleId) {
        etapes.push({
          id: courant.id,
          libelle: courant.libelle,
          diplomant: courant.diplomant,
          autreCycle: courant.cycleLibelle,
        });
        break;
      }
      etapes.push({ id: courant.id, libelle: courant.libelle, diplomant: courant.diplomant });
      courant = courant.niveauSuivantId === null ? undefined : parId.get(courant.niveauSuivantId);
    }
    return etapes;
  });
}

/** Valeur du choix « aucun niveau suivant » dans le formulaire. */
export const SANS_SUIVANT = "";

/**
 * Choix du niveau suivant : tous les niveaux de l'école, y compris d'autres cycles (L3 → M1),
 * sauf le niveau édité lui-même. L'API refuse les boucles et les niveaux déjà précédés.
 */
export function optionsNiveauSuivant(
  niveaux: readonly Niveau[],
  niveauEdite?: number,
): ComboboxOption[] {
  const autres = niveaux
    .filter((n) => n.id !== niveauEdite)
    .sort(
      (a, b) =>
        a.cycleLibelle.localeCompare(b.cycleLibelle) ||
        a.numero - b.numero ||
        a.code.localeCompare(b.code),
    )
    .map((n) => ({
      value: String(n.id),
      label: `${n.libelle} (${n.code})`,
      description: n.cycleLibelle,
    }));
  return [
    {
      value: SANS_SUIVANT,
      label: "referentiel.libelles.aucunFinParcours",
      description: "referentiel.libelles.sortieParcours",
    },
    ...autres,
  ];
}

/** Libellé du niveau suivant dans le tableau. */
export function libelleSuivant(niveau: Niveau, niveaux: readonly Niveau[]): string {
  if (niveau.niveauSuivantId === null) return "referentiel.libelles.finParcours";
  const suivant = niveaux.find((n) => n.id === niveau.niveauSuivantId);
  if (!suivant) return niveau.niveauSuivantCode ?? "—";
  return suivant.cycleId === niveau.cycleId
    ? suivant.libelle
    : `${suivant.libelle} (${suivant.cycleLibelle})`;
}

/*
 * Lot B. Comme pour le lot A, aucune règle métier : les listes de choix suivent les données de
 * l'API (niveaux couverts, filières, statut de l'année) pour le confort, et l'API refuse le reste.
 */

type CouleurBadge = "neutral" | "blue" | "green" | "orange";

export const STATUT_ANNEE: Record<StatutAnnee, { libelle: string; couleur: CouleurBadge }> = {
  EN_PREPARATION: { libelle: "referentiel.libelles.preparation", couleur: "blue" },
  OUVERTE: { libelle: "referentiel.libelles.ouverte", couleur: "green" },
  CLOTUREE: { libelle: "referentiel.libelles.cloturee", couleur: "orange" },
  ARCHIVEE: { libelle: "referentiel.libelles.archivee", couleur: "neutral" },
};

/**
 * Une année qui se prépare ou se déroule accepte semestres, sessions, classes et maquettes ;
 * clôturée ou archivée, elle ne change plus (ANNEE_NON_MODIFIABLE). Sert à masquer les actions :
 * l'API refuse de toute façon.
 */
export function anneeModifiable(annee: Pick<AnneeVue, "statut"> | undefined): boolean {
  return annee?.statut === "EN_PREPARATION" || annee?.statut === "OUVERTE";
}

/** Action proposée selon le statut (EN_PREPARATION → OUVERTE → CLOTUREE → ARCHIVEE). */
export const TRANSITION_SUIVANTE: Record<
  StatutAnnee,
  { transition: TransitionAnnee; libelle: string; confirmation: boolean } | null
> = {
  EN_PREPARATION: {
    transition: "ouverture",
    libelle: "referentiel.libelles.ouvrirAnnee",
    confirmation: false,
  },
  OUVERTE: {
    transition: "cloture",
    libelle: "referentiel.libelles.cloturerAnnee",
    confirmation: true,
  },
  CLOTUREE: {
    transition: "archivage",
    libelle: "referentiel.libelles.archiverAnnee",
    confirmation: true,
  },
  ARCHIVEE: null,
};

/**
 * Année affichée : celle demandée dans l'adresse si elle existe, sinon l'année ouverte, sinon la
 * première de la liste (la plus récente, dans l'ordre renvoyé par l'API).
 */
export function anneeParDefaut(
  annees: readonly AnneeVue[],
  demandee?: number,
): AnneeVue | undefined {
  return (
    annees.find((a) => a.id === demandee) ?? annees.find((a) => a.statut === "OUVERTE") ?? annees[0]
  );
}

export const TYPE_SESSION: Record<TypeSession, string> = {
  NORMALE: "referentiel.libelles.sessionNormale",
  RATTRAPAGE: "referentiel.libelles.sessionRattrapage",
};

export const NATURE_EVALUATION: Record<NatureEvaluation, string> = {
  CC: "referentiel.libelles.controleContinuCc",
  TP: "referentiel.libelles.travauxPratiquesTp",
  SN: "referentiel.libelles.sessionNormaleSn",
  RAT: "referentiel.libelles.rattrapageRat",
};

/** Date ISO « aaaa-mm-jj » de l'API (sans heure) → « 01/10/2026 », sans décalage de fuseau. */
export function formaterJour(iso: string): string {
  return formaterDate(iso, "UTC");
}

/** 40 → « 40 % » ; 33.33 → « 33,33 % » (fr) ou « 33.33% » (en). */
export function formaterPourcentage(pourcentage: number, langue = "fr"): string {
  const nombre = new Intl.NumberFormat(langue, { maximumFractionDigits: 2 }).format(pourcentage);
  return langue === "fr" ? `${nombre} %` : `${nombre}%`;
}

export function parCode<T extends { code: string }>(liste: readonly T[]): T[] {
  return [...liste].sort((a, b) => a.code.localeCompare(b.code));
}

/** Filières d'un cycle, par code. */
export function filieresDuCycle(filieres: readonly FiliereVue[], cycleId: number): FiliereVue[] {
  return parCode(filieres.filter((f) => f.cycle.id === cycleId));
}

/**
 * Filières qui couvrent un niveau, d'après leurs niveaux couverts : une classe ou une maquette d'Ing
 * 1 ne propose pas ISI. L'API refuse les autres (FILIERE_NE_COUVRE_PAS_NIVEAU).
 */
export function filieresCouvrant(filieres: readonly FiliereVue[], niveauId: number): FiliereVue[] {
  return parCode(filieres.filter((f) => f.niveaux.some((n) => n.id === niveauId)));
}

/** Spécialités des filières données, par code. */
export function specialitesDes(
  specialites: readonly SpecialiteVue[],
  filiereIds: readonly number[],
): SpecialiteVue[] {
  return parCode(specialites.filter((s) => filiereIds.includes(s.filiere.id)));
}

/** Niveaux de l'école par cycle, pour les listes de choix (« Ing 3 · Cycle Ingénieur »). */
export function optionsNiveaux(niveaux: readonly Niveau[]): { value: string; label: string }[] {
  return [...niveaux]
    .sort(
      (a, b) =>
        a.cycleLibelle.localeCompare(b.cycleLibelle) ||
        a.numero - b.numero ||
        a.code.localeCompare(b.code),
    )
    .map((n) => ({ value: String(n.id), label: `${n.libelle} · ${n.cycleLibelle}` }));
}

/** Onglets de l'écran, dans l'ordre ; « structure » est l'onglet par défaut (sans ?onglet=). */
export const ONGLETS = ["structure", "annees", "classes", "catalogue", "maquettes"] as const;
export type Onglet = (typeof ONGLETS)[number];

/** Valeur de ?onglet= : un onglet inconnu ou absent ouvre « Structure ». */
export function ongletParametre(valeur: string): Onglet {
  return ONGLETS.find((o) => o === valeur) ?? "structure";
}

/** Valeur de ?cycle=, ?annee= ou ?niveau= : un identifiant entier positif, sinon rien. */
export function identifiantParametre(valeur: string): number | undefined {
  return /^\d{1,18}$/.test(valeur) && Number(valeur) > 0 ? Number(valeur) : undefined;
}

/**
 * Niveau de l'onglet « Maquettes », qui en exige un : celui choisi, sinon celui de la première UE
 * programmée de l'année, sinon le premier des listes de choix.
 */
export function niveauParDefaut(
  niveaux: readonly Niveau[],
  maquettes: readonly MaquetteVue[],
  demande?: number,
): number | undefined {
  if (demande !== undefined && niveaux.some((n) => n.id === demande)) return demande;
  const premier = maquettes[0]?.niveau.id ?? optionsNiveaux(niveaux)[0]?.value;
  return premier === undefined ? undefined : Number(premier);
}

/**
 * Classes de l'année affichées : celles du niveau choisi (toutes sans choix), par niveau dans
 * l'ordre des listes de choix, puis par libellé (l'API ne trie pas les classes, cf. SPEC § 4).
 */
export function classesAffichees(
  classes: readonly ClasseVue[],
  niveaux: readonly Niveau[],
  niveauId?: number,
): ClasseVue[] {
  const rang = new Map(optionsNiveaux(niveaux).map((o, i) => [Number(o.value), i]));
  return classes
    .filter((c) => niveauId === undefined || c.niveau.id === niveauId)
    .sort(
      (a, b) =>
        (rang.get(a.niveau.id) ?? rang.size) - (rang.get(b.niveau.id) ?? rang.size) ||
        a.libelle.localeCompare(b.libelle, "fr", { numeric: true }),
    );
}

export type GroupeSemestre = { semestre: SemestreVue; maquettes: MaquetteVue[] };

/**
 * Maquette d'un niveau, semestre par semestre (par rang), semestres encore vides compris. Les UE
 * gardent l'ordre de l'API.
 */
export function maquettesParSemestre(
  semestres: readonly SemestreVue[],
  maquettes: readonly MaquetteVue[],
  niveauId: number,
): GroupeSemestre[] {
  return [...semestres]
    .sort((a, b) => a.rang - b.rang)
    .map((semestre) => ({
      semestre,
      maquettes: maquettes.filter((m) => m.semestre.id === semestre.id && m.niveau.id === niveauId),
    }));
}
