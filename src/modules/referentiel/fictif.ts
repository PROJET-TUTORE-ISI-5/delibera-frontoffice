import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import type {
  AnneeVue,
  Catalogue,
  ClasseVue,
  CodeLibelleRequete,
  CreerAnneeRequete,
  CreerFiliereRequete,
  CreerSpecialiteRequete,
  Cycle,
  DonneesClasse,
  DonneesCycle,
  DonneesEnseignement,
  DonneesMaquette,
  DonneesNiveau,
  DonneesTypeEvaluation,
  ElementCatalogueVue,
  EnseignementVue,
  FiliereVue,
  MaquetteVue,
  Niveau,
  NiveauxRequete,
  Reference,
  SemestreRequete,
  SemestreVue,
  SessionRequete,
  SessionVue,
  SpecialiteVue,
  StatutAnnee,
  TransitionAnnee,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : une école inventée avec
 * un cycle Ingénieur (Ing 1 → Ing 5), une Licence dont le L3 diplômant mène au Master, et un Master.
 * Les modifications vivent en mémoire jusqu'au redémarrage du serveur de développement. Les refus
 * imitent ceux de l'API (codes uniques, un seul précédent, pas de boucle) pour essayer l'écran ;
 * ils ne remplacent pas les contrôles de l'API.
 */

type Stockage = {
  cycles: Cycle[];
  niveaux: Omit<Niveau, "cycleCode" | "cycleLibelle" | "niveauSuivantCode">[];
};

export type EchecFictif =
  "INTROUVABLE" | "CODE_CYCLE_PRIS" | "CODE_NIVEAU_PRIS" | "DEJA_PRECEDE" | "BOUCLE";

function initial(): Stockage {
  const n = (
    id: number,
    code: string,
    numero: number,
    libelle: string,
    cycleId: number,
    niveauSuivantId: number | null,
    diplomant = false,
  ) => ({ id, code, numero, libelle, cycleId, niveauSuivantId, diplomant });
  return {
    cycles: [
      { id: 1, code: "ING", libelle: "Cycle Ingénieur" },
      { id: 2, code: "LIC", libelle: "Licence" },
      { id: 3, code: "MAS", libelle: "Master" },
    ],
    niveaux: [
      n(11, "ING1", 1, "Ing 1", 1, 12),
      n(12, "ING2", 2, "Ing 2", 1, 13),
      n(13, "ING3", 3, "Ing 3", 1, 14),
      n(14, "ING4", 4, "Ing 4", 1, 15),
      n(15, "ING5", 5, "Ing 5", 1, null, true),
      n(21, "L1", 1, "L1", 2, 22),
      n(22, "L2", 2, "L2", 2, 23),
      n(23, "L3", 3, "L3", 2, 31, true),
      n(31, "M1", 1, "M1", 3, 32),
      n(32, "M2", 2, "M2", 3, null, true),
    ],
  };
}

const memoire = globalThis as typeof globalThis & { __delibera_referentiel_fictif?: Stockage };

function stock(): Stockage {
  memoire.__delibera_referentiel_fictif ??= initial();
  return memoire.__delibera_referentiel_fictif;
}

function prochainId(ids: number[]): number {
  return Math.max(100, ...ids) + 1;
}

export function cyclesFictifs(): Cycle[] {
  return stock().cycles;
}

export function niveauxFictifs(): Niveau[] {
  const { cycles, niveaux } = stock();
  return niveaux.map((n) => {
    const cycle = cycles.find((c) => c.id === n.cycleId)!;
    const suivant = niveaux.find((s) => s.id === n.niveauSuivantId);
    return {
      ...n,
      cycleCode: cycle.code,
      cycleLibelle: cycle.libelle,
      niveauSuivantCode: suivant?.code ?? null,
    };
  });
}

/** Création (id null) ou modification ; renvoie l'identifiant, ou le motif du refus. */
export function enregistrerCycleFictif(
  id: number | null,
  donnees: DonneesCycle,
): { id: number } | EchecFictif {
  const { cycles } = stock();
  if (cycles.some((c) => c.code === donnees.code && c.id !== id)) return "CODE_CYCLE_PRIS";
  if (id === null) {
    const cree = { id: prochainId(cycles.map((c) => c.id)), ...donnees };
    cycles.push(cree);
    return { id: cree.id };
  }
  const cycle = cycles.find((c) => c.id === id);
  if (!cycle) return "INTROUVABLE";
  Object.assign(cycle, donnees);
  return { id };
}

export function enregistrerNiveauFictif(
  id: number | null,
  donnees: DonneesNiveau,
): { id: number } | EchecFictif {
  const { cycles, niveaux } = stock();
  const existant = id === null ? undefined : niveaux.find((n) => n.id === id);
  if (id !== null && !existant) return "INTROUVABLE";
  if (!cycles.some((c) => c.id === donnees.cycleId)) return "INTROUVABLE";
  if (niveaux.some((n) => n.code === donnees.code && n.id !== id)) return "CODE_NIVEAU_PRIS";

  const suivant = donnees.niveauSuivantId;
  if (suivant !== null) {
    if (!niveaux.some((n) => n.id === suivant)) return "INTROUVABLE";
    if (suivant === id) return "BOUCLE";
    if (niveaux.some((n) => n.niveauSuivantId === suivant && n.id !== id)) return "DEJA_PRECEDE";
    // En suivant la chaîne depuis le niveau suivant, on ne doit pas revenir au niveau édité.
    let courant = niveaux.find((n) => n.id === suivant);
    const vus = new Set<number>();
    while (courant && id !== null && !vus.has(courant.id)) {
      if (courant.niveauSuivantId === id) return "BOUCLE";
      vus.add(courant.id);
      courant = niveaux.find((n) => n.id === courant!.niveauSuivantId);
    }
  }

  if (existant) {
    Object.assign(existant, donnees);
    return { id: existant.id };
  }
  const cree = { id: prochainId(niveaux.map((n) => n.id)), ...donnees };
  niveaux.push(cree);
  return { id: cree.id };
}

/** Remet les données d'origine (tests). */
export function reinitialiserReferentielFictif(): void {
  memoire.__delibera_referentiel_fictif = initial();
  memoireAcademique.__delibera_referentiel_academique_fictif = initialAcademique();
}

/*
 * Lot B (SPEC.md § 4.2) : années, semestres, sessions, filières, spécialités, classes, UE, EC et
 * maquettes de la même école inventée. Les refus lèvent une ErreurApi avec le code de l'API, pour
 * que les Server Functions traitent la session fictive comme l'API. Les crédits d'une maquette sont
 * sommés ici parce que ce module joue le rôle de l'API (serveur seulement) ; l'écran ne les
 * recalcule jamais.
 */

type FiliereStockee = {
  id: number;
  code: string;
  libelle: string;
  cycleId: number;
  niveauIds: number[];
};
type SpecialiteStockee = { id: number; code: string; libelle: string; filiereId: number };
type ClasseStockee = DonneesClasse & { id: number };
type MaquetteStockee = DonneesMaquette & { id: number };

type StockageAcademique = {
  annees: AnneeVue[];
  semestres: SemestreVue[];
  sessions: SessionVue[];
  filieres: FiliereStockee[];
  specialites: SpecialiteStockee[];
  classes: ClasseStockee[];
  ues: ElementCatalogueVue[];
  ecs: ElementCatalogueVue[];
  maquettes: MaquetteStockee[];
};

function evaluations(cc: number, tp: number, sn: number): DonneesTypeEvaluation[] {
  return [
    ...(cc ? [{ nature: "CC" as const, libelle: "Contrôle continu", pourcentage: cc }] : []),
    ...(tp ? [{ nature: "TP" as const, libelle: "Travaux pratiques", pourcentage: tp }] : []),
    ...(sn ? [{ nature: "SN" as const, libelle: "Examen", pourcentage: sn }] : []),
    { nature: "RAT", libelle: "Rattrapage", pourcentage: 100 },
  ];
}

function maquetteInitiale(
  id: number,
  [ueId, niveauId, semestreId]: [number, number, number],
  filiereIds: number[],
  enseignements: DonneesEnseignement[],
  specialiteIds: number[] = [],
): MaquetteStockee {
  return {
    id,
    ueId,
    niveauId,
    semestreId,
    obligatoire: true,
    filiereIds,
    specialiteIds,
    enseignements,
  };
}

function initialAcademique(): StockageAcademique {
  const mathematiques = (): DonneesEnseignement[] => [
    { ecId: 81, credits: 3, typesEvaluation: evaluations(40, 0, 60) },
    { ecId: 82, credits: 3, typesEvaluation: evaluations(40, 0, 60) },
  ];
  return {
    annees: [
      {
        id: 1,
        code: "2025-2026",
        dateDebut: "2025-10-01",
        dateFin: "2026-07-31",
        statut: "CLOTUREE",
      },
      {
        id: 2,
        code: "2026-2027",
        dateDebut: "2026-10-01",
        dateFin: "2027-07-31",
        statut: "OUVERTE",
      },
    ],
    semestres: [
      { id: 101, anneeId: 1, libelle: "Semestre 1", rang: 1 },
      { id: 102, anneeId: 1, libelle: "Semestre 2", rang: 2 },
      { id: 201, anneeId: 2, libelle: "Semestre 1", rang: 1 },
      { id: 202, anneeId: 2, libelle: "Semestre 2", rang: 2 },
    ],
    sessions: [
      { id: 111, anneeId: 1, type: "NORMALE", dateDebut: "2026-01-12", dateFin: "2026-01-30" },
      { id: 112, anneeId: 1, type: "RATTRAPAGE", dateDebut: "2026-03-02", dateFin: "2026-03-13" },
      { id: 211, anneeId: 2, type: "NORMALE", dateDebut: "2027-01-11", dateFin: "2027-01-29" },
    ],
    filieres: [
      { id: 41, code: "TC", libelle: "Tronc commun", cycleId: 1, niveauIds: [11, 12] },
      {
        id: 42,
        code: "ISI",
        libelle: "Ingénierie des systèmes d’information",
        cycleId: 1,
        niveauIds: [13, 14, 15],
      },
      {
        id: 43,
        code: "SRT",
        libelle: "Systèmes, réseaux et télécoms",
        cycleId: 1,
        niveauIds: [13, 14, 15],
      },
      { id: 44, code: "INFO", libelle: "Informatique", cycleId: 2, niveauIds: [21, 22, 23] },
      { id: 45, code: "MSI", libelle: "Systèmes d’information", cycleId: 3, niveauIds: [31, 32] },
    ],
    specialites: [
      { id: 51, code: "ISI-GL", libelle: "Génie logiciel", filiereId: 42 },
      { id: 52, code: "ISI-SD", libelle: "Science des données", filiereId: 42 },
    ],
    classes: [
      { id: 61, anneeId: 2, libelle: "Ing 1 A", niveauId: 11, filiereId: 41, specialiteId: null },
      { id: 62, anneeId: 2, libelle: "Ing 3 ISI", niveauId: 13, filiereId: 42, specialiteId: null },
      { id: 63, anneeId: 2, libelle: "Ing 3 SRT", niveauId: 13, filiereId: 43, specialiteId: null },
      { id: 64, anneeId: 1, libelle: "Ing 1 A", niveauId: 11, filiereId: 41, specialiteId: null },
    ],
    ues: [
      { id: 71, code: "MATH101", libelle: "Mathématiques pour l’ingénieur" },
      { id: 72, code: "INFO101", libelle: "Algorithmique et programmation" },
      { id: 73, code: "GL301", libelle: "Génie logiciel" },
      { id: 74, code: "RES301", libelle: "Réseaux" },
    ],
    ecs: [
      { id: 81, code: "ALG", libelle: "Algèbre linéaire" },
      { id: 82, code: "ANA", libelle: "Analyse" },
      { id: 83, code: "PROG", libelle: "Programmation" },
      { id: 84, code: "ALGO", libelle: "Algorithmique" },
      { id: 85, code: "UML", libelle: "Modélisation UML" },
      { id: 86, code: "TEST", libelle: "Tests logiciels" },
      { id: 87, code: "TCP", libelle: "Protocoles TCP/IP" },
    ],
    maquettes: [
      maquetteInitiale(91, [71, 11, 201], [41], mathematiques()),
      maquetteInitiale(
        92,
        [72, 11, 201],
        [41],
        [
          { ecId: 83, credits: 4, typesEvaluation: evaluations(30, 20, 50) },
          { ecId: 84, credits: 2, typesEvaluation: evaluations(40, 0, 60) },
        ],
      ),
      maquetteInitiale(
        93,
        [73, 13, 201],
        [42],
        [
          { ecId: 85, credits: 3, typesEvaluation: evaluations(40, 0, 60) },
          { ecId: 86, credits: 2, typesEvaluation: evaluations(40, 60, 0) },
        ],
        [51],
      ),
      maquetteInitiale(94, [71, 11, 101], [41], mathematiques()),
    ],
  };
}

const memoireAcademique = globalThis as typeof globalThis & {
  __delibera_referentiel_academique_fictif?: StockageAcademique;
};

function stockAcademique(): StockageAcademique {
  memoireAcademique.__delibera_referentiel_academique_fictif ??= initialAcademique();
  return memoireAcademique.__delibera_referentiel_academique_fictif;
}

function refus(status: 404 | 409 | 422, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

function trouver<T extends { id: number }>(liste: readonly T[], id: number, quoi: string): T {
  const trouve = liste.find((e) => e.id === id);
  if (!trouve) refus(404, "RESSOURCE_INTROUVABLE", `${quoi} introuvable dans l'école.`);
  return trouve;
}

function exigerModifiable(annee: AnneeVue): void {
  if (annee.statut === "CLOTUREE" || annee.statut === "ARCHIVEE") {
    refus(422, "ANNEE_NON_MODIFIABLE", `L'année ${annee.code} ne change plus.`);
  }
}

function exigerDates(dateDebut: string, dateFin: string): void {
  if (!(dateDebut < dateFin)) {
    refus(422, "DATES_INVALIDES", "La date de début doit précéder la date de fin.");
  }
}

function exigerCodeLibre(
  liste: readonly { id: number; code: string }[],
  code: string,
  id: number | null,
  erreur: string,
): void {
  if (liste.some((e) => e.code === code && e.id !== id)) {
    refus(409, erreur, `Le code ${code} est déjà utilisé.`);
  }
}

function reference(e: { id: number; code: string; libelle: string }): Reference {
  return { id: e.id, code: e.code, libelle: e.libelle };
}

function niveauFictif(id: number) {
  return trouver(stock().niveaux, id, "Niveau");
}

// --- Lectures ---

export function anneesFictives(): AnneeVue[] {
  return [...stockAcademique().annees].sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
}

export function semestresFictifs(anneeId: number): SemestreVue[] {
  const { annees, semestres } = stockAcademique();
  trouver(annees, anneeId, "Année académique");
  return semestres.filter((s) => s.anneeId === anneeId).sort((a, b) => a.rang - b.rang);
}

export function sessionsFictives(anneeId: number): SessionVue[] {
  const { annees, sessions } = stockAcademique();
  trouver(annees, anneeId, "Année académique");
  return sessions.filter((s) => s.anneeId === anneeId);
}

function vueFiliere(f: FiliereStockee): FiliereVue {
  const cycle = trouver(stock().cycles, f.cycleId, "Cycle");
  const niveaux = f.niveauIds
    .map(niveauFictif)
    .sort((a, b) => a.numero - b.numero || a.code.localeCompare(b.code));
  return { ...reference(f), cycle: reference(cycle), niveaux: niveaux.map(reference) };
}

export function filieresFictives(): FiliereVue[] {
  return stockAcademique().filieres.map(vueFiliere);
}

function vueSpecialite(s: SpecialiteStockee): SpecialiteVue {
  const filiere = trouver(stockAcademique().filieres, s.filiereId, "Filière");
  return { ...reference(s), filiere: reference(filiere) };
}

export function specialitesFictives(): SpecialiteVue[] {
  return stockAcademique().specialites.map(vueSpecialite);
}

function vueClasse(c: ClasseStockee): ClasseVue {
  const { annees, filieres, specialites } = stockAcademique();
  const annee = trouver(annees, c.anneeId, "Année académique");
  const specialite =
    c.specialiteId === null ? null : trouver(specialites, c.specialiteId, "Spécialité");
  return {
    id: c.id,
    libelle: c.libelle,
    anneeId: annee.id,
    anneeCode: annee.code,
    niveau: reference(niveauFictif(c.niveauId)),
    filiere: reference(trouver(filieres, c.filiereId, "Filière")),
    specialite: specialite && reference(specialite),
  };
}

export function classesFictives(anneeId?: number, niveauId?: number): ClasseVue[] {
  return stockAcademique()
    .classes.filter(
      (c) =>
        (anneeId === undefined || c.anneeId === anneeId) &&
        (niveauId === undefined || c.niveauId === niveauId),
    )
    .map(vueClasse);
}

export function uesFictives(): ElementCatalogueVue[] {
  return stockAcademique().ues;
}

export function ecsFictifs(): ElementCatalogueVue[] {
  return stockAcademique().ecs;
}

function vueMaquette(m: MaquetteStockee): MaquetteVue {
  const { annees, semestres, filieres, specialites, ues, ecs } = stockAcademique();
  const semestre = trouver(semestres, m.semestreId, "Semestre");
  const annee = trouver(annees, semestre.anneeId, "Année académique");
  const enseignements: EnseignementVue[] = m.enseignements.map((e, i) => {
    const id = m.id * 100 + i + 1;
    return {
      id,
      ec: reference(trouver(ecs, e.ecId, "EC")),
      credits: e.credits,
      typesEvaluation: e.typesEvaluation.map((t, j) => ({ id: id * 10 + j + 1, ...t })),
    };
  });
  return {
    id: m.id,
    ue: reference(trouver(ues, m.ueId, "UE")),
    niveau: reference(niveauFictif(m.niveauId)),
    semestre: {
      id: semestre.id,
      libelle: semestre.libelle,
      rang: semestre.rang,
      anneeId: annee.id,
      anneeCode: annee.code,
    },
    obligatoire: m.obligatoire,
    credits: m.enseignements.reduce((somme, e) => somme + e.credits, 0),
    filieres: m.filiereIds.map((id) => reference(trouver(filieres, id, "Filière"))),
    specialites: m.specialiteIds.map((id) => reference(trouver(specialites, id, "Spécialité"))),
    enseignements,
  };
}

export function maquettesFictives(anneeId?: number, niveauId?: number): MaquetteVue[] {
  const { semestres, maquettes } = stockAcademique();
  return maquettes
    .filter((m) => {
      const semestre = semestres.find((s) => s.id === m.semestreId);
      return (
        (anneeId === undefined || semestre?.anneeId === anneeId) &&
        (niveauId === undefined || m.niveauId === niveauId)
      );
    })
    .map(vueMaquette)
    .sort((a, b) => a.semestre.rang - b.semestre.rang || a.ue.code.localeCompare(b.ue.code));
}

// --- Années, semestres, sessions ---

export function creerAnneeFictive(donnees: CreerAnneeRequete): AnneeVue {
  const { annees } = stockAcademique();
  exigerCodeLibre(annees, donnees.code, null, "CODE_ANNEE_DEJA_UTILISE");
  exigerDates(donnees.dateDebut, donnees.dateFin);
  const annee: AnneeVue = {
    id: prochainId(annees.map((a) => a.id)),
    ...donnees,
    statut: "EN_PREPARATION",
  };
  annees.push(annee);
  return annee;
}

const TRANSITIONS: Record<TransitionAnnee, [StatutAnnee, StatutAnnee]> = {
  ouverture: ["EN_PREPARATION", "OUVERTE"],
  cloture: ["OUVERTE", "CLOTUREE"],
  archivage: ["CLOTUREE", "ARCHIVEE"],
};

export function changerStatutAnneeFictif(id: number, transition: TransitionAnnee): AnneeVue {
  const annee = trouver(stockAcademique().annees, id, "Année académique");
  const [attendu, nouveau] = TRANSITIONS[transition];
  if (annee.statut !== attendu) {
    refus(
      422,
      "TRANSITION_ANNEE_INVALIDE",
      `L'année ${annee.code} est au statut ${annee.statut} : elle ne peut pas passer à ${nouveau}.`,
    );
  }
  annee.statut = nouveau;
  return annee;
}

export function ajouterSemestreFictif(anneeId: number, donnees: SemestreRequete): SemestreVue {
  const { annees, semestres } = stockAcademique();
  const annee = trouver(annees, anneeId, "Année académique");
  exigerModifiable(annee);
  if (donnees.rang < 1) refus(422, "RANG_INVALIDE", "Le rang d'un semestre commence à 1.");
  if (semestres.some((s) => s.anneeId === anneeId && s.rang === donnees.rang)) {
    refus(
      409,
      "RANG_SEMESTRE_DEJA_UTILISE",
      `L'année ${annee.code} a déjà un semestre de rang ${donnees.rang}.`,
    );
  }
  const semestre = { id: prochainId(semestres.map((s) => s.id)), anneeId, ...donnees };
  semestres.push(semestre);
  return semestre;
}

export function ajouterSessionFictive(anneeId: number, donnees: SessionRequete): SessionVue {
  const { annees, sessions } = stockAcademique();
  const annee = trouver(annees, anneeId, "Année académique");
  exigerModifiable(annee);
  exigerDates(donnees.dateDebut, donnees.dateFin);
  if (sessions.some((s) => s.anneeId === anneeId && s.type === donnees.type)) {
    refus(409, "SESSION_DEJA_DEFINIE", `L'année ${annee.code} a déjà une session ${donnees.type}.`);
  }
  const session = { id: prochainId(sessions.map((s) => s.id)), anneeId, ...donnees };
  sessions.push(session);
  return session;
}

// --- Filières et spécialités ---

function niveauxDuCycleFictifs(cycleId: number, niveauIds: readonly number[]): number[] {
  if (niveauIds.length === 0) {
    refus(422, "NIVEAUX_OBLIGATOIRES", "Une filière couvre au moins un niveau.");
  }
  for (const id of niveauIds) {
    const niveau = niveauFictif(id);
    if (niveau.cycleId !== cycleId) {
      refus(
        422,
        "NIVEAU_HORS_CYCLE",
        `Le niveau ${niveau.code} n'appartient pas au cycle de la filière.`,
      );
    }
  }
  return [...new Set(niveauIds)];
}

export function creerFiliereFictive(donnees: CreerFiliereRequete): FiliereVue {
  const { filieres } = stockAcademique();
  exigerCodeLibre(filieres, donnees.code, null, "CODE_FILIERE_DEJA_UTILISE");
  trouver(stock().cycles, donnees.cycleId, "Cycle");
  const filiere: FiliereStockee = {
    id: prochainId(filieres.map((f) => f.id)),
    code: donnees.code,
    libelle: donnees.libelle,
    cycleId: donnees.cycleId,
    niveauIds: niveauxDuCycleFictifs(donnees.cycleId, donnees.niveauIds),
  };
  filieres.push(filiere);
  return vueFiliere(filiere);
}

export function modifierFiliereFictive(id: number, donnees: CodeLibelleRequete): FiliereVue {
  const { filieres } = stockAcademique();
  const filiere = trouver(filieres, id, "Filière");
  exigerCodeLibre(filieres, donnees.code, id, "CODE_FILIERE_DEJA_UTILISE");
  Object.assign(filiere, donnees);
  return vueFiliere(filiere);
}

export function definirNiveauxFictifs(id: number, donnees: NiveauxRequete): FiliereVue {
  const { filieres, classes, maquettes } = stockAcademique();
  const filiere = trouver(filieres, id, "Filière");
  const nouveaux = niveauxDuCycleFictifs(filiere.cycleId, donnees.niveauIds);
  const retires = filiere.niveauIds.filter((n) => !nouveaux.includes(n));
  const utilise = retires.some(
    (n) =>
      classes.some((c) => c.filiereId === id && c.niveauId === n) ||
      maquettes.some((m) => m.filiereIds.includes(id) && m.niveauId === n),
  );
  if (utilise) {
    refus(
      409,
      "NIVEAU_UTILISE",
      `Une classe ou une maquette relie encore la filière ${filiere.code} à un niveau retiré.`,
    );
  }
  filiere.niveauIds = nouveaux;
  return vueFiliere(filiere);
}

export function creerSpecialiteFictive(donnees: CreerSpecialiteRequete): SpecialiteVue {
  const { filieres, specialites } = stockAcademique();
  exigerCodeLibre(specialites, donnees.code, null, "CODE_SPECIALITE_DEJA_UTILISE");
  trouver(filieres, donnees.filiereId, "Filière");
  const specialite = { id: prochainId(specialites.map((s) => s.id)), ...donnees };
  specialites.push(specialite);
  return vueSpecialite(specialite);
}

export function modifierSpecialiteFictive(id: number, donnees: CodeLibelleRequete): SpecialiteVue {
  const { specialites } = stockAcademique();
  const specialite = trouver(specialites, id, "Spécialité");
  exigerCodeLibre(specialites, donnees.code, id, "CODE_SPECIALITE_DEJA_UTILISE");
  Object.assign(specialite, donnees);
  return vueSpecialite(specialite);
}

// --- Classes ---

function exigerFiliereCouvre(filiere: FiliereStockee, niveauId: number): void {
  if (!filiere.niveauIds.includes(niveauId)) {
    refus(
      422,
      "FILIERE_NE_COUVRE_PAS_NIVEAU",
      `La filière ${filiere.code} ne couvre pas le niveau ${niveauFictif(niveauId).code}.`,
    );
  }
}

function exigerSpecialiteDe(specialiteId: number, filiereIds: readonly number[]): void {
  const specialite = trouver(stockAcademique().specialites, specialiteId, "Spécialité");
  if (!filiereIds.includes(specialite.filiereId)) {
    refus(
      422,
      "SPECIALITE_HORS_FILIERE",
      `La spécialité ${specialite.code} n'appartient pas à la filière choisie.`,
    );
  }
}

export function enregistrerClasseFictive(id: number | null, donnees: DonneesClasse): ClasseVue {
  const { annees, classes, filieres } = stockAcademique();
  const existante = id === null ? undefined : trouver(classes, id, "Classe");
  // Comme l'API : l'année d'une classe ne change pas.
  const anneeId = existante?.anneeId ?? donnees.anneeId;
  exigerModifiable(trouver(annees, anneeId, "Année académique"));
  if (classes.some((c) => c.anneeId === anneeId && c.libelle === donnees.libelle && c.id !== id)) {
    refus(409, "LIBELLE_CLASSE_DEJA_UTILISE", `L'année a déjà une classe « ${donnees.libelle} ».`);
  }
  const filiere = trouver(filieres, donnees.filiereId, "Filière");
  exigerFiliereCouvre(filiere, donnees.niveauId);
  if (donnees.specialiteId !== null) exigerSpecialiteDe(donnees.specialiteId, [filiere.id]);
  if (existante) {
    Object.assign(existante, { ...donnees, anneeId });
    return vueClasse(existante);
  }
  const classe = { id: prochainId(classes.map((c) => c.id)), ...donnees };
  classes.push(classe);
  return vueClasse(classe);
}

// --- Catalogue ---

export function enregistrerElementCatalogueFictif(
  catalogue: Catalogue,
  id: number | null,
  donnees: CodeLibelleRequete,
): ElementCatalogueVue {
  const liste = stockAcademique()[catalogue];
  const ue = catalogue === "ues";
  const existant = id === null ? undefined : trouver(liste, id, ue ? "UE" : "EC");
  exigerCodeLibre(liste, donnees.code, id, ue ? "CODE_UE_DEJA_UTILISE" : "CODE_EC_DEJA_UTILISE");
  if (existant) {
    Object.assign(existant, donnees);
    return existant;
  }
  const element = { id: prochainId(liste.map((e) => e.id)), ...donnees };
  liste.push(element);
  return element;
}

// --- Maquettes ---

function exigerEnseignementsValides(enseignements: readonly DonneesEnseignement[]): void {
  if (enseignements.length === 0) {
    refus(422, "ENSEIGNEMENTS_OBLIGATOIRES", "Une UE de la maquette a au moins un enseignement.");
  }
  const vus = new Set<number>();
  for (const e of enseignements) {
    const ec = trouver(stockAcademique().ecs, e.ecId, "EC");
    if (vus.has(ec.id)) refus(422, "EC_EN_DOUBLE", `L'EC ${ec.code} figure deux fois dans l'UE.`);
    vus.add(ec.id);
    if (e.credits <= 0) {
      refus(422, "CREDITS_INVALIDES", `Les crédits de l'EC ${ec.code} sont positifs.`);
    }
    if (e.typesEvaluation.length === 0) {
      refus(422, "TYPES_EVALUATION_OBLIGATOIRES", `L'EC ${ec.code} a au moins une évaluation.`);
    }
    if (new Set(e.typesEvaluation.map((t) => t.libelle)).size !== e.typesEvaluation.length) {
      refus(
        422,
        "LIBELLE_EVALUATION_EN_DOUBLE",
        `L'EC ${ec.code} a deux évaluations de même libellé.`,
      );
    }
    if (e.typesEvaluation.some((t) => t.pourcentage <= 0 || t.pourcentage > 100)) {
      refus(422, "POURCENTAGE_INVALIDE", "Un pourcentage est compris entre 0 (exclu) et 100.");
    }
    const centiemes = e.typesEvaluation
      .filter((t) => t.nature !== "RAT")
      .reduce((somme, t) => somme + Math.round(t.pourcentage * 100), 0);
    if (centiemes !== 10_000) {
      refus(
        422,
        "POURCENTAGES_INVALIDES",
        `Les évaluations CC, TP et SN de l'EC ${ec.code} doivent totaliser 100 %.`,
      );
    }
  }
}

export function enregistrerMaquetteFictive(
  id: number | null,
  donnees: DonneesMaquette,
): MaquetteVue {
  const { annees, semestres, maquettes, ues, filieres } = stockAcademique();
  const existante = id === null ? undefined : trouver(maquettes, id, "Maquette");
  trouver(ues, donnees.ueId, "UE");
  niveauFictif(donnees.niveauId);
  const semestre = trouver(semestres, donnees.semestreId, "Semestre");
  exigerModifiable(trouver(annees, semestre.anneeId, "Année académique"));
  const doublon = maquettes.some(
    (m) =>
      m.id !== id &&
      m.ueId === donnees.ueId &&
      m.niveauId === donnees.niveauId &&
      m.semestreId === donnees.semestreId,
  );
  if (doublon) {
    refus(
      409,
      "MAQUETTE_DEJA_DEFINIE",
      "Cette UE est déjà programmée à ce niveau et à ce semestre.",
    );
  }
  if (donnees.filiereIds.length === 0) {
    refus(422, "FILIERES_OBLIGATOIRES", "Une UE de la maquette vise au moins une filière.");
  }
  for (const filiereId of donnees.filiereIds) {
    exigerFiliereCouvre(trouver(filieres, filiereId, "Filière"), donnees.niveauId);
  }
  for (const specialiteId of donnees.specialiteIds) {
    exigerSpecialiteDe(specialiteId, donnees.filiereIds);
  }
  exigerEnseignementsValides(donnees.enseignements);
  if (existante) {
    Object.assign(existante, structuredClone(donnees));
    return vueMaquette(existante);
  }
  const maquette = { id: prochainId(maquettes.map((m) => m.id)), ...structuredClone(donnees) };
  maquettes.push(maquette);
  return vueMaquette(maquette);
}

export function supprimerMaquetteFictive(id: number): void {
  const { annees, semestres, maquettes } = stockAcademique();
  const maquette = trouver(maquettes, id, "Maquette");
  const semestre = trouver(semestres, maquette.semestreId, "Semestre");
  exigerModifiable(trouver(annees, semestre.anneeId, "Année académique"));
  maquettes.splice(maquettes.indexOf(maquette), 1);
}
