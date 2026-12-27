import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import {
  anneesFictives,
  cyclesFictifs,
  filieresFictives,
  niveauxFictifs,
  specialitesFictives,
  uesFictives,
} from "@/modules/referentiel/fictif";

import { seuilLimiteValide } from "./schemas";
import type {
  ConditionRequete,
  ConditionVue,
  EnregistrerParametresRequete,
  EnregistrerRegleRequete,
  JeuParametresVue,
  NouvelleVersionParametresRequete,
  NouvelleVersionRegleRequete,
  PorteeParametres,
  ReglagesParametres,
  Reference,
  ReglePassageVue,
  StatutVersion,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement), sur l'école inventée du
 * référentiel fictif (Ing 1 → Ing 5, Licence, Master). Ce module joue le rôle de l'API proposée
 * (SPEC.md § 4) : il versionne, active, archive et choisit le jeu applicable (A2). Ses refus lèvent
 * une ErreurApi avec les codes proposés, pour que les Server Functions traitent la session fictive
 * comme l'API. Les modifications vivent en mémoire jusqu'au redémarrage du serveur.
 */

type ConditionStockee = Omit<ConditionRequete, "ordre"> & { id: number; ordre: number };

type RegleStockee = Omit<EnregistrerRegleRequete, "conditions"> & {
  id: number;
  version: number;
  statut: StatutVersion;
  dateActivation: string | null;
  conditions: ConditionStockee[];
  deliberations: number;
};

type JeuStocke = EnregistrerParametresRequete & {
  id: number;
  version: number;
  statut: StatutVersion;
  dateActivation: string | null;
  deliberations: number;
};

type Stockage = { regles: RegleStockee[]; jeux: JeuStocke[]; prochainId: number };

function refus(status: 404 | 409 | 422, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

// --- Données initiales ---

function initial(): Stockage {
  let conditionId = 1000;
  const c = (
    variable: ConditionRequete["variable"],
    operateur: ConditionRequete["operateur"],
    valeur: number,
    options: { seuilLimite?: number; niveauId?: number; ueId?: number } = {},
  ): Omit<ConditionStockee, "ordre"> => ({
    id: conditionId++,
    variable,
    operateur,
    valeur,
    derogeable: options.seuilLimite !== undefined,
    seuilLimite: options.seuilLimite ?? null,
    niveauId: options.niveauId ?? null,
    ueId: options.ueId ?? null,
  });
  const regle = (
    id: number,
    code: string,
    version: number,
    statut: StatutVersion,
    [niveauId, filiereId, specialiteId]: [number, number | null, number | null],
    dateEffet: string,
    libelle: string,
    conditions: Omit<ConditionStockee, "ordre">[],
    deliberations = 0,
  ): RegleStockee => ({
    id,
    code,
    version,
    statut,
    libelle,
    niveauId,
    filiereId,
    specialiteId,
    dateEffet,
    dateActivation: statut === "BROUILLON" ? null : `${dateEffet}T08:00:00Z`,
    combinaison: "ET",
    conditions: conditions.map((condition, i) => ({ ...condition, ordre: i + 1 })),
    deliberations,
  });
  const reglages = (
    noteEliminatoire: number,
    delaiReclamationJours: number,
  ): ReglagesParametres => ({
    creditsAnnee: 60,
    noteValidation: 10,
    noteEliminatoire,
    capitalisationEC: true,
    modeRattrapage: "REMPLACE_SN",
    modeMoyenne: "PONDEREE_PAR_CREDITS",
    combinaisonCC: "MOYENNE",
    traitementAbsence: "ZERO",
    delaiReclamationJours,
    historiqueAnnees: 3,
    presumerCreditsAnterieurs: false,
    presumerTroncCommun: false,
  });
  const jeu = (
    id: number,
    version: number,
    statut: StatutVersion,
    [anneeId, portee, cible]: [number, PorteeParametres, number | null],
    valeurs: ReglagesParametres,
    deliberations = 0,
  ): JeuStocke => ({
    ...valeurs,
    id,
    version,
    statut,
    anneeId,
    portee,
    cycleId: portee === "CYCLE" ? cible : null,
    niveauId: portee === "NIVEAU" ? cible : null,
    dateActivation: statut === "BROUILLON" ? null : "2026-09-01T08:00:00Z",
    deliberations,
  });
  return {
    regles: [
      regle(
        1,
        "ING-N1-N2",
        1,
        "ACTIVE",
        [11, null, null],
        "2026-09-01",
        "Passage d’Ing 1 en Ing 2",
        [
          c("CREDITS_ANNUELS", "SUP_EGAL", 45, { seuilLimite: 42 }),
          c("DETTE_NIVEAU", "EGAL", 0, { niveauId: 11 }),
        ],
      ),
      regle(
        2,
        "ING-N2-N3",
        1,
        "ARCHIVEE",
        [12, null, null],
        "2025-09-01",
        "Passage d’Ing 2 en Ing 3",
        [c("CREDITS_ANNUELS", "SUP_EGAL", 45), c("DETTE_NIVEAU", "EGAL", 0, { niveauId: 11 })],
        1,
      ),
      regle(
        3,
        "ING-N2-N3",
        2,
        "ACTIVE",
        [12, null, null],
        "2026-09-01",
        "Passage d’Ing 2 en Ing 3",
        [
          c("CREDITS_ANNUELS", "SUP_EGAL", 45, { seuilLimite: 42 }),
          c("DETTE_NIVEAU", "EGAL", 0, { niveauId: 11 }),
        ],
      ),
      regle(
        4,
        "ING-N3-N4-GL",
        1,
        "ACTIVE",
        [13, 42, 51],
        "2026-09-01",
        "Passage d’Ing 3 en Ing 4, génie logiciel",
        [c("CREDITS_ANNUELS", "SUP_EGAL", 48), c("UE_VALIDEE", "EGAL", 1, { ueId: 73 })],
      ),
      regle(
        5,
        "ING-N3-N4-RT",
        1,
        "ACTIVE",
        [13, 43, null],
        "2026-09-01",
        "Passage d’Ing 3 en Ing 4, réseaux",
        [c("CREDITS_ANNUELS", "SUP_EGAL", 48), c("UE_VALIDEE", "EGAL", 1, { ueId: 74 })],
      ),
      regle(
        6,
        "ING-N4-N5",
        1,
        "BROUILLON",
        [14, null, null],
        "2027-09-01",
        "Passage d’Ing 4 en Ing 5",
        [
          c("CREDITS_ANNUELS", "SUP_EGAL", 45, { seuilLimite: 42 }),
          c("DETTE_NIVEAU", "EGAL", 0, { niveauId: 13 }),
        ],
      ),
      regle(
        7,
        "ING-N5-FIN",
        1,
        "ACTIVE",
        [15, null, null],
        "2026-09-01",
        "Fin du cycle ingénieur",
        [
          c("CREDITS_CUMULES", "SUP_EGAL", 300, { seuilLimite: 294 }),
          c("DETTE_NIVEAU", "EGAL", 0, { niveauId: 14 }),
        ],
      ),
    ],
    jeux: [
      jeu(1, 1, "ACTIVE", [2, "ECOLE", null], reglages(7, 7)),
      jeu(2, 1, "ARCHIVEE", [2, "CYCLE", 1], reglages(6, 5), 1),
      jeu(3, 2, "ACTIVE", [2, "CYCLE", 1], reglages(7, 7), 2),
      jeu(4, 1, "ACTIVE", [2, "NIVEAU", 15], reglages(7, 3)),
      jeu(5, 1, "BROUILLON", [2, "CYCLE", 2], { ...reglages(8, 10), capitalisationEC: false }),
      jeu(6, 1, "ACTIVE", [1, "ECOLE", null], reglages(7, 7), 3),
    ],
    prochainId: 100,
  };
}

const memoire = globalThis as typeof globalThis & { __delibera_regles_fictives?: Stockage };

function stock(): Stockage {
  memoire.__delibera_regles_fictives ??= initial();
  return memoire.__delibera_regles_fictives;
}

export function reinitialiserReglesFictives(): void {
  memoire.__delibera_regles_fictives = initial();
}

function prochainId(): number {
  return stock().prochainId++;
}

// --- Références du référentiel fictif ---

function reference(liste: readonly Reference[], id: number | null): Reference | null {
  if (id === null) return null;
  const trouve = liste.find((e) => e.id === id);
  return trouve ? { id: trouve.id, code: trouve.code, libelle: trouve.libelle } : null;
}

function niveaux(): Reference[] {
  return niveauxFictifs();
}

// --- Règles ---

function vueRegle(r: RegleStockee): ReglePassageVue {
  const tous = niveauxFictifs();
  const niveau = tous.find((n) => n.id === r.niveauId);
  return {
    id: r.id,
    code: r.code,
    libelle: r.libelle,
    version: r.version,
    statut: r.statut,
    modifiable: r.statut === "BROUILLON",
    dateEffet: r.dateEffet,
    dateActivation: r.dateActivation,
    combinaison: r.combinaison,
    niveau: reference(tous, r.niveauId) ?? { id: r.niveauId, code: "?", libelle: "?" },
    niveauArrivee: reference(tous, niveau?.niveauSuivantId ?? null),
    filiere: reference(filieresFictives(), r.filiereId),
    specialite: reference(specialitesFictives(), r.specialiteId),
    conditions: r.conditions.map((c): ConditionVue => ({
      id: c.id,
      ordre: c.ordre,
      variable: c.variable,
      operateur: c.operateur,
      valeur: c.valeur,
      derogeable: c.derogeable,
      seuilLimite: c.seuilLimite,
      niveau: reference(niveaux(), c.niveauId),
      ue: reference(uesFictives(), c.ueId),
    })),
    deliberations: r.deliberations,
  };
}

export function reglesFictives(): ReglePassageVue[] {
  return stock().regles.map(vueRegle);
}

function trouverRegle(id: number): RegleStockee {
  return (
    stock().regles.find((r) => r.id === id) ??
    refus(404, "RESSOURCE_INTROUVABLE", "Cette règle n’existe plus.")
  );
}

/** Contrôles de l'API proposée (SPEC.md de l'API, § 7). */
function verifierConditions(conditions: readonly ConditionRequete[]): ConditionStockee[] {
  if (conditions.length === 0) {
    refus(422, "CONDITIONS_OBLIGATOIRES", "Une règle a au moins une condition.");
  }
  return conditions.map((c, i) => {
    const rang = `Condition ${i + 1}`;
    if (c.variable === "DETTE_NIVEAU" && c.niveauId === null) {
      refus(422, "CONDITION_INCOMPLETE", `${rang} incomplète : choisissez le niveau visé.`);
    }
    if (c.variable === "UE_VALIDEE" && c.ueId === null) {
      refus(422, "CONDITION_INCOMPLETE", `${rang} incomplète : choisissez l’UE concernée.`);
    }
    if (c.seuilLimite !== null && !c.derogeable) {
      refus(
        422,
        "SEUIL_LIMITE_SANS_DEROGATION",
        `${rang} : seuil limite d’une condition non dérogeable.`,
      );
    }
    if (c.seuilLimite !== null && !seuilLimiteValide(c.operateur, c.valeur, c.seuilLimite)) {
      refus(
        422,
        "SEUIL_LIMITE_INVALIDE",
        `${rang} : le seuil limite doit rester en deçà de la valeur.`,
      );
    }
    return { ...c, id: prochainId(), ordre: i + 1 };
  });
}

function verifierPortee(niveauId: number, filiereId: number | null, specialiteId: number | null) {
  if (!niveauxFictifs().some((n) => n.id === niveauId)) {
    refus(404, "RESSOURCE_INTROUVABLE", "Ce niveau n’existe plus.");
  }
  if (filiereId !== null) {
    const filiere = filieresFictives().find((f) => f.id === filiereId);
    if (!filiere?.niveaux.some((n) => n.id === niveauId)) {
      refus(422, "FILIERE_NE_COUVRE_PAS_NIVEAU", "La filière ne couvre pas le niveau de départ.");
    }
  }
  if (specialiteId !== null) {
    const specialite = specialitesFictives().find((s) => s.id === specialiteId);
    if (!specialite || specialite.filiere.id !== filiereId) {
      refus(422, "SPECIALITE_HORS_FILIERE", "La spécialité n’appartient pas à la filière.");
    }
  }
}

export function creerRegleFictive(donnees: EnregistrerRegleRequete): ReglePassageVue {
  const { regles } = stock();
  if (regles.some((r) => r.code === donnees.code)) {
    refus(409, "CODE_REGLE_DEJA_UTILISE", "Ce code est déjà utilisé par une autre règle.");
  }
  verifierPortee(donnees.niveauId, donnees.filiereId, donnees.specialiteId);
  const regle: RegleStockee = {
    ...donnees,
    id: prochainId(),
    version: 1,
    statut: "BROUILLON",
    dateActivation: null,
    conditions: verifierConditions(donnees.conditions),
    deliberations: 0,
  };
  regles.push(regle);
  return vueRegle(regle);
}

export function modifierRegleFictive(
  id: number,
  donnees: EnregistrerRegleRequete,
): ReglePassageVue {
  const regle = trouverRegle(id);
  if (regle.statut !== "BROUILLON") {
    refus(
      422,
      "REGLE_NON_MODIFIABLE",
      "Cette version n’est plus un brouillon : créez une nouvelle version.",
    );
  }
  // Le code et la portée d'une version 2 ou plus restent ceux de la règle.
  const figee = regle.version > 1;
  if (!figee && stock().regles.some((r) => r.code === donnees.code && r.id !== id)) {
    refus(409, "CODE_REGLE_DEJA_UTILISE", "Ce code est déjà utilisé par une autre règle.");
  }
  if (!figee) verifierPortee(donnees.niveauId, donnees.filiereId, donnees.specialiteId);
  Object.assign(regle, {
    libelle: donnees.libelle,
    dateEffet: donnees.dateEffet,
    combinaison: donnees.combinaison,
    conditions: verifierConditions(donnees.conditions),
    ...(figee
      ? {}
      : {
          code: donnees.code,
          niveauId: donnees.niveauId,
          filiereId: donnees.filiereId,
          specialiteId: donnees.specialiteId,
        }),
  });
  return vueRegle(regle);
}

export function nouvelleVersionRegleFictive(
  id: number,
  donnees: NouvelleVersionRegleRequete,
): ReglePassageVue {
  const source = trouverRegle(id);
  const { regles } = stock();
  if (regles.some((r) => r.code === source.code && r.statut === "BROUILLON")) {
    refus(409, "BROUILLON_EXISTANT", `La règle ${source.code} a déjà un brouillon : reprenez-le.`);
  }
  const version = Math.max(...regles.filter((r) => r.code === source.code).map((r) => r.version));
  const regle: RegleStockee = {
    ...source,
    ...donnees,
    id: prochainId(),
    version: version + 1,
    statut: "BROUILLON",
    dateActivation: null,
    conditions: verifierConditions(donnees.conditions),
    deliberations: 0,
  };
  regles.push(regle);
  return vueRegle(regle);
}

export function activerRegleFictive(id: number): ReglePassageVue {
  const regle = trouverRegle(id);
  if (regle.statut !== "BROUILLON") {
    refus(422, "REGLE_NON_ACTIVABLE", "Seul un brouillon s’active.");
  }
  verifierConditions(regle.conditions);
  for (const r of stock().regles) {
    const memePortee =
      r.niveauId === regle.niveauId &&
      r.filiereId === regle.filiereId &&
      r.specialiteId === regle.specialiteId;
    if (r.statut === "ACTIVE" && memePortee) r.statut = "ARCHIVEE";
  }
  regle.statut = "ACTIVE";
  regle.dateActivation = new Date().toISOString();
  return vueRegle(regle);
}

// --- Paramètres ---

/** Algorithme A2 : le jeu actif le plus précis de l'année (niveau, puis cycle, puis école). */
function jeuApplicable(
  jeux: readonly JeuStocke[],
  anneeId: number,
  niveauId: number,
  cycleId: number,
) {
  const actifs = jeux.filter((j) => j.anneeId === anneeId && j.statut === "ACTIVE");
  return (
    actifs.find((j) => j.portee === "NIVEAU" && j.niveauId === niveauId) ??
    actifs.find((j) => j.portee === "CYCLE" && j.cycleId === cycleId) ??
    actifs.find((j) => j.portee === "ECOLE")
  );
}

function vueJeu(j: JeuStocke): JeuParametresVue {
  const { jeux } = stock();
  const tous = niveauxFictifs();
  const annee = anneesFictives().find((a) => a.id === j.anneeId);
  const appliques = tous
    .filter((n) => jeuApplicable(jeux, j.anneeId, n.id, n.cycleId)?.id === j.id)
    .sort((a, b) => a.cycleId - b.cycleId || a.numero - b.numero)
    .map((n) => ({ id: n.id, code: n.code, libelle: n.libelle }));
  return {
    id: j.id,
    version: j.version,
    statut: j.statut,
    modifiable: j.statut === "BROUILLON" || (j.statut === "ACTIVE" && j.deliberations === 0),
    dateActivation: j.dateActivation,
    annee: annee
      ? { id: annee.id, code: annee.code, libelle: annee.code }
      : { id: j.anneeId, code: "?", libelle: "?" },
    portee: j.portee,
    cycle: reference(cyclesFictifs(), j.cycleId),
    niveau: reference(tous, j.niveauId),
    niveauxAppliques: appliques,
    deliberations: j.deliberations,
    creditsAnnee: j.creditsAnnee,
    noteValidation: j.noteValidation,
    noteEliminatoire: j.noteEliminatoire,
    capitalisationEC: j.capitalisationEC,
    modeRattrapage: j.modeRattrapage,
    modeMoyenne: j.modeMoyenne,
    combinaisonCC: j.combinaisonCC,
    traitementAbsence: j.traitementAbsence,
    delaiReclamationJours: j.delaiReclamationJours,
    historiqueAnnees: j.historiqueAnnees,
    presumerCreditsAnterieurs: j.presumerCreditsAnterieurs,
    presumerTroncCommun: j.presumerTroncCommun,
  };
}

export function jeuxFictifs(): JeuParametresVue[] {
  return stock().jeux.map(vueJeu);
}

function trouverJeu(id: number): JeuStocke {
  return (
    stock().jeux.find((j) => j.id === id) ??
    refus(404, "RESSOURCE_INTROUVABLE", "Ce jeu de paramètres n’existe plus.")
  );
}

function verifierReglages(r: ReglagesParametres) {
  if (r.noteEliminatoire >= r.noteValidation) {
    refus(
      422,
      "NOTE_ELIMINATOIRE_INVALIDE",
      "La note éliminatoire doit être inférieure à la note de validation.",
    );
  }
}

function verifierPorteeJeu(d: EnregistrerParametresRequete) {
  if (!anneesFictives().some((a) => a.id === d.anneeId)) {
    refus(404, "RESSOURCE_INTROUVABLE", "Cette année n’existe plus.");
  }
  if (d.portee === "CYCLE" && !cyclesFictifs().some((c) => c.id === d.cycleId)) {
    refus(422, "PORTEE_INVALIDE", "Choisissez le cycle de la portée.");
  }
  if (d.portee === "NIVEAU" && !niveauxFictifs().some((n) => n.id === d.niveauId)) {
    refus(422, "PORTEE_INVALIDE", "Choisissez le niveau de la portée.");
  }
}

export function creerJeuFictif(donnees: EnregistrerParametresRequete): JeuParametresVue {
  verifierPorteeJeu(donnees);
  verifierReglages(donnees);
  const { jeux } = stock();
  const memePortee = jeux.filter(
    (j) =>
      j.anneeId === donnees.anneeId &&
      j.portee === donnees.portee &&
      j.cycleId === donnees.cycleId &&
      j.niveauId === donnees.niveauId,
  );
  if (memePortee.length > 0) {
    refus(
      409,
      "PORTEE_DEJA_COUVERTE",
      "Un jeu existe déjà pour cette portée et cette année : ouvrez-le pour en créer une version.",
    );
  }
  const jeu: JeuStocke = {
    ...donnees,
    id: prochainId(),
    version: 1,
    statut: "BROUILLON",
    dateActivation: null,
    deliberations: 0,
  };
  jeux.push(jeu);
  return vueJeu(jeu);
}

export function modifierJeuFictif(
  id: number,
  donnees: EnregistrerParametresRequete,
): JeuParametresVue {
  const jeu = trouverJeu(id);
  if (!vueJeu(jeu).modifiable) {
    refus(
      422,
      "PARAMETRES_NON_MODIFIABLES",
      "Ce jeu est figé par une délibération : créez une nouvelle version.",
    );
  }
  verifierReglages(donnees);
  // La portée d'un jeu ne change pas après sa création.
  const { anneeId, portee, cycleId, niveauId } = jeu;
  Object.assign(jeu, { ...donnees, anneeId, portee, cycleId, niveauId });
  return vueJeu(jeu);
}

export function nouvelleVersionJeuFictive(
  id: number,
  donnees: NouvelleVersionParametresRequete,
): JeuParametresVue {
  const source = trouverJeu(id);
  verifierReglages(donnees);
  const { jeux } = stock();
  const versions = jeux.filter(
    (j) =>
      j.anneeId === source.anneeId &&
      j.portee === source.portee &&
      j.cycleId === source.cycleId &&
      j.niveauId === source.niveauId,
  );
  if (versions.some((j) => j.statut === "BROUILLON")) {
    refus(409, "BROUILLON_EXISTANT", "Ce jeu a déjà un brouillon : reprenez-le.");
  }
  const jeu: JeuStocke = {
    ...source,
    ...donnees,
    id: prochainId(),
    version: Math.max(...versions.map((j) => j.version)) + 1,
    statut: "BROUILLON",
    dateActivation: null,
    deliberations: 0,
  };
  jeux.push(jeu);
  return vueJeu(jeu);
}

export function activerJeuFictif(id: number): JeuParametresVue {
  const jeu = trouverJeu(id);
  if (jeu.statut !== "BROUILLON") {
    refus(422, "PARAMETRES_NON_ACTIVABLES", "Seul un brouillon s’active.");
  }
  verifierReglages(jeu);
  for (const j of stock().jeux) {
    const memePortee =
      j.anneeId === jeu.anneeId &&
      j.portee === jeu.portee &&
      j.cycleId === jeu.cycleId &&
      j.niveauId === jeu.niveauId;
    if (j.statut === "ACTIVE" && memePortee) j.statut = "ARCHIVEE";
  }
  jeu.statut = "ACTIVE";
  jeu.dateActivation = new Date().toISOString();
  return vueJeu(jeu);
}
