import "server-only";

import type { Cycle, DonneesCycle, DonneesNiveau, Niveau } from "./types";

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
}
