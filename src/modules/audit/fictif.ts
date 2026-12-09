import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import { TAILLE_PAGE, type FiltresJournal } from "./filtres";
import type { ActionVue, DetailEntreeAudit, EntreeAudit, PageEntrees, ValeurJson } from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : un journal inventé de
 * l'école fictive, filtré et paginé comme le fait l'API (SPEC.md § 4). Aucune donnée réelle.
 */

const ACTIONS: ActionVue[] = [
  { code: "CONNEXION_REUSSIE", libelle: "Connexion réussie", categorie: "SECURITE" },
  { code: "CONNEXION_ECHOUEE", libelle: "Connexion échouée", categorie: "SECURITE" },
  { code: "REFUS_ACCES", libelle: "Refus d'accès", categorie: "SECURITE" },
  { code: "NOTE_REMPLACEE", libelle: "Note remplacée", categorie: "NOTE" },
  { code: "IMPORT_NOTES", libelle: "Import de notes", categorie: "NOTE" },
  { code: "DECISION_JURY", libelle: "Décision du jury", categorie: "DELIBERATION" },
  { code: "RELEVEMENT", libelle: "Relèvement", categorie: "DELIBERATION" },
  {
    code: "DELIBERATION_CLOTURE",
    libelle: "Clôture de la délibération",
    categorie: "DELIBERATION",
  },
  { code: "REFERENTIEL_CLASSE_CREATION", libelle: "Classe créée", categorie: "AUTRE" },
  { code: "REGLE_ACTIVATION", libelle: "Règle activée", categorie: "AUTRE" },
  { code: "JOURNAL_EXPORTE", libelle: "Journal exporté", categorie: "AUTRE" },
];

const AUTEURS: [number, string][] = [
  [1201, "Awa Exemple"],
  [1202, "Jean Fictif"],
  [1203, "Mireille Modèle"],
];

type Modele = {
  action: string;
  entite: string | null;
  resume: string;
  motif?: string;
  deliberation?: boolean;
  avant?: ValeurJson;
  apres?: ValeurJson;
  sansAuteur?: boolean;
};

const MODELES: Modele[] = [
  {
    action: "DECISION_JURY",
    entite: "SituationAcademique",
    resume: "EF24-0157 · EXEMPLE Paul : Sous condition → Admis",
    motif: "Assiduité et progression en Génie logiciel",
    deliberation: true,
    avant: { decision: "SOUS_CONDITION", ueExigees: ["ISI3101"] },
    apres: { decision: "ADMIS" },
  },
  {
    action: "RELEVEMENT",
    entite: "SituationAcademique",
    resume: "EF24-0212 · MODÈLE Inès : moyenne de Réseaux relevée",
    motif: "Cas critique, une UE à relever",
    deliberation: true,
    avant: { moyenne: "9,40" },
    apres: { moyenne: "10,00" },
  },
  {
    action: "NOTE_REMPLACEE",
    entite: "Note",
    resume: "EF24-0157 · Bases de données : 8,50 → 11,00",
    motif: "Erreur de saisie corrigée par l'enseignant",
    avant: { valeur: "8,50" },
    apres: { valeur: "11,00" },
  },
  { action: "IMPORT_NOTES", entite: "ImportNotes", resume: "Génie logiciel : 42 notes importées" },
  { action: "CONNEXION_REUSSIE", entite: null, resume: "Connexion depuis le navigateur" },
  {
    action: "CONNEXION_ECHOUEE",
    entite: null,
    resume: "Mot de passe incorrect",
    sansAuteur: true,
  },
  { action: "REFUS_ACCES", entite: null, resume: "GET /api/v1/parametres-deliberation" },
  {
    action: "REFERENTIEL_CLASSE_CREATION",
    entite: "Classe",
    resume: "Ing 3 ISI A",
    apres: { libelle: "Ing 3 ISI A", effectif: 45 },
  },
  {
    action: "REGLE_ACTIVATION",
    entite: "ReglePassage",
    resume: "Passage Ing 3 → Ing 4, version 2",
    avant: { statut: "BROUILLON" },
    apres: { statut: "ACTIVE" },
  },
];

const ORIGINE = Date.parse("2026-07-10T16:00:00Z");
const PAS = 47 * 60 * 1000;
const NOMBRE = 64;

type Stockee = EntreeAudit & { ancienneValeur: ValeurJson; nouvelleValeur: ValeurJson };

/** Journal fictif, du plus récent au plus ancien ; la clôture ferme la séance. */
const JOURNAL: Stockee[] = Array.from({ length: NOMBRE }, (_, i) => {
  const modele = MODELES[i % MODELES.length]!;
  const action = ACTIONS.find((a) => a.code === modele.action)!;
  const [utilisateurId, auteur] = modele.sansAuteur ? [null, null] : AUTEURS[i % AUTEURS.length]!;
  return {
    id: 88000 - i,
    dateAction: new Date(ORIGINE - i * PAS).toISOString(),
    utilisateurId,
    auteur,
    adresseIp: `10.0.0.${(i % 9) + 2}`,
    action: action.code,
    libelleAction: action.libelle,
    categorieAction: action.categorie,
    entite: modele.entite,
    entiteId: modele.entite ? 5500 + (i % 3) : null,
    deliberationId: modele.deliberation ? 3401 : null,
    resume: modele.resume,
    motif: modele.motif ?? null,
    ancienneValeur: modele.avant ?? null,
    nouvelleValeur: modele.apres ?? null,
  };
});

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function jourEcole(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU_PAR_DEFAUT }).format(new Date(iso));
}

function vue({ ancienneValeur: _a, nouvelleValeur: _n, ...entree }: Stockee): EntreeAudit {
  return entree;
}

function correspond(e: Stockee, f: FiltresJournal): boolean {
  const jour = jourEcole(e.dateAction);
  if (f.du && jour < f.du) return false;
  if (f.au && jour > f.au) return false;
  if (f.utilisateurId !== undefined && e.utilisateurId !== f.utilisateurId) return false;
  if (f.action && e.action !== f.action) return false;
  if (f.entite && e.entite !== f.entite) return false;
  if (f.entiteId !== undefined && e.entiteId !== f.entiteId) return false;
  if (f.deliberationId !== undefined && e.deliberationId !== f.deliberationId) return false;
  if (f.texte) {
    const cible = normaliser([e.resume, e.motif, e.auteur, e.libelleAction].join(" "));
    if (!cible.includes(normaliser(f.texte))) return false;
  }
  return true;
}

export function actionsFictives(): ActionVue[] {
  return ACTIONS;
}

/** GET /journal-audit : `page` compte à partir de 0. */
export function pageFictive(filtres: FiltresJournal, page: number): PageEntrees {
  if (filtres.du && filtres.au && filtres.du > filtres.au) {
    throw new ErreurApi({
      status: 422,
      code: "PERIODE_INVALIDE",
      title: "Période invalide",
      detail: "La date de début doit précéder la date de fin.",
    });
  }
  const trouvees = JOURNAL.filter((e) => correspond(e, filtres));
  return {
    content: trouvees.slice(page * TAILLE_PAGE, (page + 1) * TAILLE_PAGE).map(vue),
    totalElements: trouvees.length,
    totalPages: Math.max(1, Math.ceil(trouvees.length / TAILLE_PAGE)),
    number: page,
    size: TAILLE_PAGE,
  };
}

/** GET /journal-audit/{id} ; `undefined` si l'entrée est inconnue. */
export function detailFictif(id: number): DetailEntreeAudit | undefined {
  const e = JOURNAL.find((x) => x.id === id);
  if (!e) return undefined;
  const historique = e.entite
    ? JOURNAL.filter((x) => x.entite === e.entite && x.entiteId === e.entiteId).slice(0, 50)
    : [e];
  return {
    entree: vue(e),
    ancienneValeur: e.ancienneValeur,
    nouvelleValeur: e.nouvelleValeur,
    historique: historique.map(vue),
  };
}
