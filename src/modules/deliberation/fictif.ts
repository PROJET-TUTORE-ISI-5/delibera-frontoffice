import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import { anneesFictives, niveauxFictifs } from "@/modules/referentiel/fictif";
import { resumesFictifs } from "@/modules/securite/utilisateurs/fictif";

import type {
  DecisionVue,
  DeliberationVue,
  ReclamationVue,
  RelevementVue,
  EtatDecision,
  RapportPreDeliberation,
  SituationVue,
  StatutDeliberation,
} from "./types";

/**
 * API de M7 simulée pour DELIBERA_SESSION_FICTIVE (développement seulement), en mémoire du
 * serveur. Noms et matricules inventés (loi n° 2024/017 : aucune donnée réelle). Elle lève les
 * mêmes erreurs que l'API pour les cas que l'interface doit traiter.
 */

export type Stockage = {
  deliberations: DeliberationVue[];
  /** Situations en vigueur, par délibération. */
  situations: Map<number, SituationVue[]>;
  /** Versions remplacées, par identifiant de situation. */
  anciennes: Map<number, SituationVue>;
  /** Décisions du jury, par proposition. */
  decisions: Map<number, DecisionVue>;
  /** Notes relevées, par résultat d'EC, à partir d'une version de la situation. */
  notesRelevees: Map<number, { note: number; version: number }>;
  relevements: Map<number, RelevementVue[]>;
  /** Date de calcul, par situation. */
  datesCalcul: Map<number, string>;
  /** Réclamations, les plus récentes d'abord (lot 4). */
  reclamations: ReclamationVue[];
  /** Dernière réouverture, par délibération (absente de DeliberationVue). */
  datesReouverture: Map<number, string>;
};

const NOMS = ["ADA", "BEKO", "DIMA", "ELONG", "FOMEN", "GANA", "HEKO", "IBOLO", "JEMBA", "KONO"];
const PRENOMS = ["Alice", "Bruno", "Carine", "David", "Estelle", "Franck", "Grâce", "Hervé"];
/** Crédits annuels des 48 étudiants fictifs : admis, à délibérer (42 à 44), ajournés. */
export const CREDITS = [
  60, 58, 42, 52, 44, 60, 36, 55, 43, 60, 48, 30, 57, 60, 45, 42, 39, 60, 54, 46, 60, 43, 33, 59,
  60, 50, 44, 47, 60, 41, 56, 60, 45, 38, 60, 53, 42, 60, 49, 27, 60, 51, 60, 44, 58, 35, 60, 46,
];

export function etatPour(credits: number, i: number): EtatDecision {
  if (i === 11 || i === 39) return "BLOQUE_POUR_DETTE";
  if (credits >= 45) return i % 9 === 4 ? "ADMIS_APRES_RATTRAPAGE" : "ADMIS";
  if (credits >= 42) return "A_DELIBERER";
  return "AJOURNE";
}

export const EXPLICATIONS: Record<EtatDecision, string> = {
  ADMIS: "45 crédits ou plus : condition de la règle satisfaite.",
  ADMIS_APRES_RATTRAPAGE: "Condition satisfaite après la session de rattrapage.",
  A_DELIBERER: "Entre le seuil limite (42) et le seuil (45) : le jury statue.",
  SOUS_CONDITION: "Admis sous condition par le jury.",
  AJOURNE: "Moins de 42 crédits : en dessous du seuil limite.",
  BLOQUE_POUR_DETTE: "Dette non soldée : condition non dérogeable.",
};

function situationsInitiales(deliberationId: number, version = 1): SituationVue[] {
  return CREDITS.map((credits, i) => {
    const etat = etatPour(credits, i);
    return {
      // Une relance crée de nouvelles situations : identifiants propres à chaque version.
      id: deliberationId * 100_000 + version * 1000 + i + 1,
      propositionId: deliberationId * 100_000 + version * 1000 + i + 1,
      inscriptionAnnuelleId: deliberationId * 100 + i + 1,
      matricule: `ETU-${String(i + 1).padStart(4, "0")}`,
      nom: NOMS[i % NOMS.length],
      prenom: PRENOMS[(i * 3) % PRENOMS.length],
      filiere: "TC",
      version,
      creditsAnnuels: credits,
      creditsCumules: credits,
      creditsReputes: 0,
      detteTotale: etat === "BLOQUE_POUR_DETTE" ? 6 : 0,
      moyenne: Math.round((8 + credits / 7.5) * 100) / 100,
      incomplete: i === 29,
      etatPropose: etat,
      explication: EXPLICATIONS[etat],
      regle: "ING-N1-N2",
      regleVersion: 1,
      etatDecide: null,
      etatRetenu: etat,
      verrou: 0,
    };
  });
}

function deliberation(
  id: number,
  anneeId: number,
  niveauId: number,
  statut: StatutDeliberation,
  dates: Partial<
    Pick<DeliberationVue, "datePreDeliberation" | "dateSeance" | "dateCloture" | "datePublication">
  >,
): DeliberationVue {
  const annee = anneesFictives().find((a) => a.id === anneeId)!;
  const niveau = niveauxFictifs().find((n) => n.id === niveauId)!;
  const lancee = statut !== "EN_PREPARATION";
  return {
    id,
    anneeId,
    anneeCode: annee.code,
    anneeStatut: annee.statut,
    niveauId,
    niveauCode: niveau.code,
    cycleId: niveau.cycleId,
    cycleLibelle: "Cycle Ingénieur",
    statut,
    parametres: lancee ? { id: 5, version: 2 } : null,
    regles: lancee
      ? [{ id: 21, code: "ING-N1-N2", version: 1, filiere: null, specialite: null }]
      : [],
    jury: lancee
      ? [
          {
            utilisateurId: 0,
            nomComplet: "Session Exemple",
            qualite: "PRESIDENT",
            dateDesignation: "2026-11-20",
            compteActif: true,
          },
          {
            utilisateurId: 7,
            nomComplet: "Paul Mbida",
            qualite: "MEMBRE",
            dateDesignation: "2026-11-20",
            compteActif: true,
          },
        ]
      : [],
    datePreDeliberation: dates.datePreDeliberation ?? null,
    dateSeance: dates.dateSeance ?? null,
    dateCloture: dates.dateCloture ?? null,
    datePublication: dates.datePublication ?? null,
    verrou: 0,
  };
}

/** Date et heure UTC d'il y a `jours` jours, au format de l'API (sans fuseau). */
function ilYA(jours: number): string {
  return new Date(Date.now() - jours * 86_400_000).toISOString().slice(0, 19);
}

/** Réclamations fictives d'Ing 1 2025-2026 (délibération 3) : une reçue, une rejetée. */
function reclamationsInitiales(situations: SituationVue[]): ReclamationVue[] {
  const etudiant = (s: SituationVue) => ({
    inscriptionAnnuelleId: s.inscriptionAnnuelleId,
    matricule: s.matricule,
    nom: s.nom,
    prenom: s.prenom,
  });
  const base = {
    deliberationId: 3,
    resultatEcId: null,
    ec: null,
    issue: null,
    dateCloture: null,
    enregistreePar: "Session Exemple",
    motifDemande: null,
    dateDemande: null,
    demandeePar: null,
    motifReouverture: null,
    dateReouverture: null,
    autoriseePar: null,
    verrou: 0,
  };
  return [
    {
      ...base,
      id: 2,
      numero: "REC-2026-002",
      ...etudiant(situations[15]!),
      objet: "Contestation de la décision",
      motif: "Exemple fictif : l'étudiant conteste l'ajournement à 42 crédits.",
      dateDepot: ilYA(1).slice(0, 10),
      statut: "RECUE",
    },
    {
      ...base,
      id: 1,
      numero: "REC-2026-001",
      ...etudiant(situations[6]!),
      objet: "Barème de l'examen",
      motif: "Exemple fictif : barème jugé trop sévère.",
      dateDepot: ilYA(2).slice(0, 10),
      statut: "REJETEE",
      issue: "Barème conforme au règlement.",
      dateCloture: ilYA(1),
    },
  ];
}

function initial(): Stockage {
  return {
    deliberations: [
      deliberation(1, 2, 11, "PRE_DELIBEREE", { datePreDeliberation: "2026-12-18T17:05:00" }),
      deliberation(2, 2, 12, "EN_PREPARATION", {}),
      // Clôturée puis publiée il y a deux jours : le délai de réclamation (7 jours) court.
      deliberation(3, 1, 11, "CLOTUREE", {
        datePreDeliberation: ilYA(5).slice(0, 10) + "T09:00:00",
        dateSeance: ilYA(4).slice(0, 10) + "T08:00:00",
        dateCloture: ilYA(3).slice(0, 10) + "T12:30:00",
        datePublication: ilYA(2).slice(0, 10),
      }),
    ],
    situations: new Map([
      [1, situationsInitiales(1)],
      // Clôturée : le jury a statué sur chaque dossier à délibérer (sinon pas de clôture).
      [
        3,
        situationsInitiales(3).map((s) =>
          s.etatPropose === "A_DELIBERER"
            ? { ...s, etatDecide: "AJOURNE" as const, etatRetenu: "AJOURNE" as const }
            : s,
        ),
      ],
    ]),
    anciennes: new Map(),
    decisions: new Map(),
    notesRelevees: new Map(),
    relevements: new Map(),
    datesCalcul: new Map(),
    reclamations: reclamationsInitiales(situationsInitiales(3)),
    datesReouverture: new Map(),
  };
}

const memoire = globalThis as typeof globalThis & { __delibera_deliberation_fictive?: Stockage };

export function stock(): Stockage {
  memoire.__delibera_deliberation_fictive ??= initial();
  return memoire.__delibera_deliberation_fictive;
}

/** Pour les tests. */
export function reinitialiserDeliberationsFictives(): void {
  memoire.__delibera_deliberation_fictive = initial();
}

export function introuvable(): never {
  throw new ErreurApi({
    status: 404,
    code: "RESSOURCE_INTROUVABLE",
    title: "Délibération introuvable",
  });
}

export function trouver(id: number): DeliberationVue {
  return stock().deliberations.find((d) => d.id === id) ?? introuvable();
}

export function nonModifiable(detail: string): never {
  throw new ErreurApi({ status: 422, code: "DELIBERATION_NON_MODIFIABLE", detail });
}

export const maintenant = () => new Date().toISOString().slice(0, 19);

export function deliberationsFictives(filtres: {
  anneeId?: number;
  niveauId?: number;
  statut?: StatutDeliberation;
}): DeliberationVue[] {
  return structuredClone(
    stock()
      .deliberations.filter(
        (d) =>
          (!filtres.anneeId || d.anneeId === filtres.anneeId) &&
          (!filtres.niveauId || d.niveauId === filtres.niveauId) &&
          (!filtres.statut || d.statut === filtres.statut),
      )
      .map((d) => avecComptesActifs({ ...d, regles: [] }))
      .sort((a, b) => b.anneeCode.localeCompare(a.anneeCode) || a.niveauId - b.niveauId),
  );
}

export function deliberationFictive(id: number): DeliberationVue {
  return structuredClone(avecReperes(avecComptesActifs(trouver(id))));
}

/** Délai de réclamation du jeu de paramètres fictif. */
export const DELAI_RECLAMATION_JOURS = 7;

/**
 * Comme l'API (décision 0033) : conditions des règles figées (seuil 45, seuil limite 42), délai de
 * réclamation, fin du délai après la publication, dernière réclamation qui a rouvert.
 */
function avecReperes(d: DeliberationVue): DeliberationVue {
  const reouverte = stock()
    .reclamations.filter((r) => r.deliberationId === d.id && r.dateReouverture)
    .sort((a, b) => b.dateReouverture!.localeCompare(a.dateReouverture!))[0];
  return {
    ...d,
    regles: d.regles.map((r) => ({
      ...r,
      conditions: [
        {
          id: r.id * 10 + 1,
          ordre: 1,
          variable: "CREDITS_ANNUELS",
          operateur: "SUP_EGAL",
          valeur: 45,
          derogeable: true,
          seuilLimite: 42,
          niveau: null,
          ue: null,
        },
      ],
    })),
    delaiReclamationJours: d.parametres ? DELAI_RECLAMATION_JOURS : null,
    finDelaiReclamation:
      d.parametres && d.datePublication
        ? new Date(
            Date.parse(`${d.datePublication}T00:00:00Z`) + DELAI_RECLAMATION_JOURS * 86_400_000,
          )
            .toISOString()
            .slice(0, 10)
        : null,
    reouverture: reouverte
      ? {
          reclamationId: reouverte.id,
          numero: reouverte.numero,
          inscriptionAnnuelleId: reouverte.inscriptionAnnuelleId,
          matricule: reouverte.matricule,
          nom: reouverte.nom,
          prenom: reouverte.prenom,
          dateReouverture: reouverte.dateReouverture!,
          motif: reouverte.motifReouverture,
        }
      : null,
  };
}

/** Comme l'API (décision 0030) : `compteActif` suit le statut actuel des comptes fictifs. */
function avecComptesActifs(d: DeliberationVue): DeliberationVue {
  const actifs = new Set(
    resumesFictifs()
      .filter((c) => c.statut === "ACTIF")
      .map((c) => c.id),
  );
  return { ...d, jury: d.jury.map((m) => ({ ...m, compteActif: actifs.has(m.utilisateurId) })) };
}

export function creerDeliberationFictive(anneeId: number, niveauId: number): DeliberationVue {
  const annee = anneesFictives().find((a) => a.id === anneeId);
  if (!annee || !niveauxFictifs().some((n) => n.id === niveauId)) introuvable();
  if (annee.statut !== "OUVERTE") {
    throw new ErreurApi({
      status: 422,
      code: "ANNEE_NON_OUVERTE",
      detail: `L'année ${annee.code} n'est pas ouverte.`,
    });
  }
  if (stock().deliberations.some((d) => d.anneeId === anneeId && d.niveauId === niveauId)) {
    throw new ErreurApi({
      status: 409,
      code: "DELIBERATION_EXISTANTE",
      detail: "Une délibération existe déjà pour cette année et ce niveau.",
    });
  }
  const id = Math.max(0, ...stock().deliberations.map((d) => d.id)) + 1;
  const cree = deliberation(id, anneeId, niveauId, "EN_PREPARATION", {});
  stock().deliberations.push(cree);
  return structuredClone(cree);
}

export function lancerPreDeliberationFictive(id: number): RapportPreDeliberation {
  const d = trouver(id);
  if (d.statut === "CLOTUREE") nonModifiable("La délibération est clôturée.");
  if (d.statut === "EN_SEANCE" || d.statut === "ROUVERTE") {
    throw new ErreurApi({
      status: 422,
      code: "TRANSITION_INTERDITE",
      detail: "La séance est ouverte : la pré-délibération ne se relance plus.",
    });
  }
  // Chaque lancement reprend les versions actives (décision API 0041) : le jeu fictif ne change
  // pas, seul le premier lancement en retient de nouvelles.
  const figee = d.parametres === null;
  const precedentes = stock().situations.get(id) ?? [];
  const version = (precedentes[0]?.version ?? 0) + 1;
  for (const s of precedentes) stock().anciennes.set(s.id, s);
  const situations = situationsInitiales(id, version);
  stock().situations.set(id, situations);
  const modele = deliberation(id, d.anneeId, d.niveauId, "PRE_DELIBEREE", {});
  Object.assign(d, {
    statut: "PRE_DELIBEREE",
    parametres: modele.parametres,
    regles: modele.regles,
    jury: d.jury.length > 0 ? d.jury : modele.jury,
    datePreDeliberation: maintenant(),
    verrou: d.verrou + 1,
  });
  const parEtat: Partial<Record<EtatDecision, number>> = {};
  for (const s of situations) parEtat[s.etatPropose] = (parEtat[s.etatPropose] ?? 0) + 1;
  return {
    situations: situations.length,
    parEtat,
    incompletes: situations.filter((s) => s.incomplete).length,
    sansRegle: [
      { inscriptionAnnuelleId: id * 100 + 99, matricule: "ETU-0099", nom: "LOBE", prenom: "Ines" },
    ],
    figee,
    reprisesRattachees: 2,
    reprisesSansDette: [],
  };
}

export function ouvrirSeanceFictive(id: number): DeliberationVue {
  const d = trouver(id);
  if (d.statut === "CLOTUREE") nonModifiable("La délibération est clôturée.");
  if (d.statut !== "PRE_DELIBEREE") {
    throw new ErreurApi({
      status: 422,
      code: "TRANSITION_INTERDITE",
      detail: "Seule une délibération pré-délibérée ouvre sa séance.",
    });
  }
  if (!d.jury.some((m) => m.qualite === "PRESIDENT")) {
    throw new ErreurApi({
      status: 422,
      code: "JURY_INVALIDE",
      detail: "Le jury n'est pas constitué.",
    });
  }
  Object.assign(d, { statut: "EN_SEANCE", dateSeance: maintenant(), verrou: d.verrou + 1 });
  return structuredClone(d);
}

export function situationsFictives(id: number, etat?: EtatDecision): SituationVue[] {
  trouver(id);
  const toutes = stock().situations.get(id) ?? [];
  return structuredClone(etat ? toutes.filter((s) => s.etatPropose === etat) : toutes);
}
