/**
 * État de l'écran du journal, gardé dans l'adresse (?du=…&texte=…&page=2&entree=12) : il se
 * partage et survit au rechargement. Fonctions pures, utilisables côté serveur et navigateur.
 */

/** Entrées par page (SPEC.md § 3, imposé par l'API). */
export const TAILLE_PAGE = 50;

export const VUES_JOURNAL = ["tableau", "chronologie"] as const;
export type VueJournal = (typeof VUES_JOURNAL)[number];

/** Filtres de GET /journal-audit. Les jours sont ceux du fuseau de l'école (AAAA-MM-JJ). */
export type FiltresJournal = {
  du?: string;
  au?: string;
  utilisateurId?: number;
  action?: string;
  entite?: string;
  entiteId?: number;
  deliberationId?: number;
  texte?: string;
};

export type EtatJournal = {
  filtres: FiltresJournal;
  /** À partir de 1 dans l'adresse ; l'API compte à partir de 0. */
  page: number;
  vue: VueJournal;
  /** Entrée ouverte dans le panneau de détail. */
  entree?: number;
};

export const ETAT_INITIAL: EtatJournal = { filtres: {}, page: 1, vue: "tableau" };

type ParametresAdresse = Record<string, string | string[] | undefined>;

const JOUR = /^(\d{4})-(\d{2})-(\d{2})$/;

function premier(valeur: string | string[] | undefined): string {
  return ((Array.isArray(valeur) ? valeur[0] : valeur) ?? "").trim();
}

function entier(valeur: string | string[] | undefined): number | undefined {
  const texte = premier(valeur);
  if (!/^\d{1,15}$/.test(texte)) return undefined;
  const n = Number(texte);
  return n > 0 ? n : undefined;
}

/** Jour AAAA-MM-JJ qui existe au calendrier ; sinon ignoré. */
function jour(valeur: string | string[] | undefined): string | undefined {
  const texte = premier(valeur);
  const m = JOUR.exec(texte);
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCDate() === Number(m[3]) && d.getUTCMonth() === Number(m[2]) - 1
    ? texte
    : undefined;
}

function texteOuRien(valeur: string | string[] | undefined): string | undefined {
  return premier(valeur) || undefined;
}

/** Lit l'état depuis les paramètres de l'adresse ; une valeur invalide est ignorée. */
export function lireEtat(parametres: ParametresAdresse): EtatJournal {
  const filtres: FiltresJournal = {
    du: jour(parametres.du),
    au: jour(parametres.au),
    utilisateurId: entier(parametres.utilisateurId),
    action: texteOuRien(parametres.action),
    entite: texteOuRien(parametres.entite),
    entiteId: entier(parametres.entiteId),
    deliberationId: entier(parametres.deliberationId),
    texte: texteOuRien(parametres.texte),
  };
  const vue = premier(parametres.vue);
  return {
    filtres: sansVides(filtres),
    page: entier(parametres.page) ?? 1,
    vue: (VUES_JOURNAL as readonly string[]).includes(vue) ? (vue as VueJournal) : "tableau",
    entree: entier(parametres.entree),
  };
}

function sansVides<T extends object>(objet: T): T {
  return Object.fromEntries(
    Object.entries(objet).filter(([, v]) => v !== undefined && v !== ""),
  ) as T;
}

/** Adresse de l'état (« ?du=…&page=2 »), sans les valeurs par défaut ; « » si rien. */
export function versRecherche(etat: EtatJournal): string {
  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(sansVides(etat.filtres))) {
    recherche.set(cle, String(valeur));
  }
  if (etat.vue !== "tableau") recherche.set("vue", etat.vue);
  if (etat.page > 1) recherche.set("page", String(etat.page));
  if (etat.entree !== undefined) recherche.set("entree", String(etat.entree));
  return recherche.size > 0 ? `?${recherche}` : "";
}

/** Paramètres de GET /journal-audit et /journal-audit/export. */
export function versParametresApi(
  filtres: FiltresJournal,
  page?: number,
): Record<string, string | number> {
  const parametres: Record<string, string | number> = { ...sansVides(filtres) };
  if (page !== undefined) parametres.page = Math.max(page - 1, 0);
  return parametres;
}

/** Vrai si au moins un filtre est posé. */
export function aDesFiltres(filtres: FiltresJournal): boolean {
  return Object.keys(sansVides(filtres)).length > 0;
}

/** Jour choisi dans le calendrier (date locale du navigateur) -> « AAAA-MM-JJ ». */
export function versJour(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const j = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mois}-${j}`;
}

/** « AAAA-MM-JJ » -> date locale, pour le calendrier. */
export function depuisJour(jourIso: string | undefined): Date | undefined {
  const m = jourIso ? JOUR.exec(jourIso) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}
