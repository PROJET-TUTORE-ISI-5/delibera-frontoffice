/**
 * Types de M9 – Audit (CU11). Ils reprennent exactement les records de l'API
 * (`VuesAudit` de delibera-core-api) : dates en UTC (ISO 8601), libellés et catégories des actions
 * fournis par l'API.
 */

/** Catégorie d'une action : couleur du badge et du point de la chronologie. */
export const CATEGORIES_ACTION = ["SECURITE", "NOTE", "DELIBERATION", "AUTRE"] as const;
export type CategorieAction = (typeof CATEGORIES_ACTION)[number];

/** GET /journal-audit/actions : une action connue de l'API. */
export type ActionVue = { code: string; libelle: string; categorie: CategorieAction };

/** Une entrée du journal. */
export type EntreeAudit = {
  id: number;
  /** Instant UTC. */
  dateAction: string;
  utilisateurId: number | null;
  /** « Prénom Nom » ; absent sans auteur identifié (connexion échouée, traitement automatique). */
  auteur: string | null;
  adresseIp: string | null;
  action: string;
  libelleAction: string;
  categorieAction: CategorieAction;
  entite: string | null;
  entiteId: number | null;
  deliberationId: number | null;
  resume: string | null;
  motif: string | null;
};

/** Valeur JSON enregistrée avant ou après une action. */
export type ValeurJson =
  string | number | boolean | null | ValeurJson[] | { [champ: string]: ValeurJson };

/** GET /journal-audit/{id}. */
export type DetailEntreeAudit = {
  entree: EntreeAudit;
  ancienneValeur: ValeurJson;
  nouvelleValeur: ValeurJson;
  /** Entrées du même objet, de la plus récente à la plus ancienne (50 au plus). */
  historique: EntreeAudit[];
};

/** GET /journal-audit : page de Spring Data (50 entrées). `number` commence à 0. */
export type PageEntrees = {
  content: EntreeAudit[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
};
