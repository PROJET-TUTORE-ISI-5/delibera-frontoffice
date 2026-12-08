/**
 * Écoles clientes (M2, CU15), console de l'administrateur de la plateforme. Formes reprises des
 * DTO de l'API (EcoleDto de delibera-core-api : EcoleReponse, CreerEcoleRequete,
 * SuspensionRequete). Dates en AAAA-MM-JJ.
 */

export type StatutEcole = "ACTIVE" | "SUSPENDUE";

/** Comptes d'une école par état : des nombres seulement (BNF13). */
export type ComptesEcole = {
  actifs: number;
  enAttenteActivation: number;
  desactives: number;
  total: number;
};

/** École cliente (GET /ecoles, réponse des actions). */
export type Ecole = {
  id: number;
  code: string;
  nom: string;
  sigle: string;
  statut: StatutEcole;
  /** Date d'adhésion, dans le fuseau de l'école. */
  dateAdhesion: string;
  /** Identifiant IANA (Africa/Douala). */
  fuseauHoraire: string;
  /** Code TOTP exigé à la connexion. */
  doubleAuthentification: boolean;
  /** Absent d'une API qui ne le fournit pas encore (branche feature/ecole-nombre-comptes). */
  comptes?: ComptesEcole;
};

/** Corps de POST /ecoles : l'école et son premier administrateur. */
export type DonneesNouvelleEcole = {
  code: string;
  nom: string;
  sigle: string;
  /** Absent : Africa/Douala (fuseau par défaut de l'API). */
  fuseauHoraire?: string;
  doubleAuthentification: boolean;
  administrateur: { email: string; prenom: string; nom: string };
};

/** Page de Spring Data : seul `content` est lu. */
export type PageApi<T> = { content: T[] };

/** Réponse d'une Server Function de la console ; `id` : école créée. */
export type ResultatEcole =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };
