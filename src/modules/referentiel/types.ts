/**
 * Référentiel académique (M3, CU01), lot A : cycles et niveaux. Formes reprises des records de
 * l'API (CycleResponse, NiveauResponse, EnregistrerCycleRequest, EnregistrerNiveauRequest de
 * delibera-core-api). L'école n'est jamais envoyée par le client : l'API la déduit du jeton.
 */

/** Cycle de l'école (GET /cycles). */
export type Cycle = { id: number; code: string; libelle: string };

/** Niveau de l'école, avec son cycle et son niveau suivant (GET /niveaux). */
export type Niveau = {
  id: number;
  code: string;
  /** Numéro du niveau dans son cycle. */
  numero: number;
  libelle: string;
  /** Le niveau délivre un diplôme ; indépendant du niveau suivant (L3 est diplômant et mène à M1). */
  diplomant: boolean;
  cycleId: number;
  cycleCode: string;
  cycleLibelle: string;
  /** Absent (null) pour une sortie de parcours. Peut appartenir à un autre cycle. */
  niveauSuivantId: number | null;
  niveauSuivantCode: string | null;
};

/** Corps de POST /cycles et de PUT /cycles/{id}. */
export type DonneesCycle = { code: string; libelle: string };

/** Corps de POST /niveaux et de PUT /niveaux/{id}. */
export type DonneesNiveau = {
  code: string;
  numero: number;
  libelle: string;
  diplomant: boolean;
  cycleId: number;
  niveauSuivantId: number | null;
};

/**
 * Liste paginée de Spring Data (GET /cycles, GET /niveaux). Seul `content` est lu : il existe dans
 * les deux formes de sérialisation de Spring Data (directe et « via DTO »).
 */
export type PageApi<T> = { content: T[] };

/** Réponse d'une Server Function de cet écran ; `id` : élément créé. */
export type ResultatReferentiel =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };
