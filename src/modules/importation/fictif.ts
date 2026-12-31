import { ErreurApi } from "@/lib/api/probleme";

import type {
  ApercuImport,
  ColonneVue,
  CorrectionSaisie,
  DonneesValidation,
  ImportVue,
  LigneCorrigee,
  PageLignes,
  RapportImport,
  TypeDonnees,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement). Sans « server-only » :
 * l'assistant les utilise aussi dans le navigateur, car le relais n'atteint pas l'API sans
 * session réelle. Ce module joue le rôle de l'API : aperçu d'un fichier (sans le lire), anomalies,
 * validation et historique, en mémoire jusqu'au rechargement. Matricules et noms inventés.
 */

const COLONNES: Readonly<Record<TypeDonnees, readonly string[]>> = {
  ETUDIANTS_INSCRIPTIONS: ["matricule", "nom", "prenom", "niveau", "filiere", "statut"],
  MAQUETTE: ["semestre", "niveau", "filiere", "code_ue", "libelle_ue", "code_ec", "credits"],
  INSCRIPTIONS_PEDAGOGIQUES: ["matricule", "code_ec", "motif"],
  NOTES: ["matricule", "code_ec", "type_evaluation", "note", "statut"],
  NOTES_RATTRAPAGE: ["matricule", "code_ec", "note", "statut"],
  ACQUIS: ["matricule", "code_ec", "annee", "credits", "origine"],
};

const NB_LIGNES = 132;

function colonnesModele(type: TypeDonnees): ColonneVue[] {
  return COLONNES[type].map((nom) => ({
    nom,
    description: `Colonne ${nom} du modèle`,
    obligatoire: true,
    exemple: nom === "matricule" ? "ETU-0001" : "",
  }));
}

function valeur(colonne: string, i: number): string {
  switch (colonne) {
    case "matricule":
      // Ligne 12 du fichier (11e ligne de données) : matricule absent, comme l'anomalie.
      if (i === 11) return "";
      return `ETU-${String(i).padStart(4, "0")}`;
    case "nom":
      return "Exemple";
    case "prenom":
      return ["Alice", "Bruno", "Chloé", "David"][i % 4];
    case "code_ec":
      return ["EC-ALGO1", "EC-PROG1", "EC-MATH1"][i % 3];
    case "note":
      return ((i * 7) % 21).toFixed(2);
    case "statut":
      return "PRESENT";
    case "type_evaluation":
      return "SN";
    default:
      return "…";
  }
}

let suivant = 9000;
const imports: ImportVue[] = [
  {
    id: 8001,
    type: "ETUDIANTS_INSCRIPTIONS",
    nomFichier: "inscriptions-ing1-fictif.xlsx",
    anneeId: 0,
    statut: "VALIDE",
    dateImport: "2026-10-02T15:05:00",
    dateValidation: "2026-10-02T15:06:00",
    expireLe: null,
    nbLignes: 132,
    nbImportees: 125,
    nbExclues: 0,
    nbAnomalies: 7,
    nbCorrections: 2,
  },
];
const apercus = new Map<number, ApercuImport>();

/** Aperçu fictif : en-têtes du modèle, deux anomalies, sans lire le contenu du fichier. */
export function analyserFictif(nomFichier: string, type: TypeDonnees, anneeId: number) {
  const id = suivant++;
  const colonnes = [...COLONNES[type]];
  const apercu: ApercuImport = {
    id,
    type,
    nomFichier,
    anneeId,
    colonnesFichier: colonnes,
    colonnesModele: colonnesModele(type),
    correspondance: Object.fromEntries(colonnes.map((c) => [c, c])),
    colonnesManquantes: [],
    premieresLignes: Array.from({ length: 20 }, (_, i) => ({
      numero: i + 2,
      valeurs: colonnes.map((c) => valeur(c, i + 1)),
    })),
    nbLignes: NB_LIGNES,
    anomalies: [
      {
        ligne: 12,
        colonne: "matricule",
        code: "VALEUR_OBLIGATOIRE",
        message: "Valeur obligatoire absente : matricule.",
      },
      {
        ligne: 58,
        colonne: null,
        code: "DOUBLON_FICHIER",
        message: "Ligne identique à la ligne 14 du fichier.",
      },
    ],
    dejaImporte: imports.some((x) => x.nomFichier === nomFichier && x.statut === "VALIDE"),
    expireLe: new Date(Date.now() + 24 * 3600_000).toISOString().slice(0, 19),
    nbCorrections: 0,
  };
  apercus.set(id, apercu);
  corrections.set(id, new Map());
  imports.unshift({
    id,
    type,
    nomFichier,
    anneeId,
    statut: "EN_ATTENTE",
    dateImport: new Date().toISOString().slice(0, 19),
    dateValidation: null,
    expireLe: apercu.expireLe,
    nbLignes: NB_LIGNES,
    nbImportees: 0,
    nbExclues: 0,
    nbAnomalies: 2,
    nbCorrections: 0,
  });
  return structuredClone(apercu);
}

/** Corrections fictives par aperçu : « ligne:colonne » → valeur. */
const corrections = new Map<number, Map<string, string>>();

function apercuConnu(id: number): ApercuImport {
  const apercu = apercus.get(id);
  if (!apercu) {
    throw new ErreurApi({
      status: 404,
      code: "RESSOURCE_INTROUVABLE",
      title: "Import introuvable",
    });
  }
  return apercu;
}

function ligneFictive(apercu: ApercuImport, numero: number): LigneCorrigee {
  const propres = corrections.get(apercu.id) ?? new Map<string, string>();
  const valeursFichier: Record<string, string> = {};
  const valeurs = apercu.colonnesFichier.map((c, i) => {
    const origine = valeur(c, numero - 1);
    const corrigee = propres.get(`${numero}:${i}`);
    if (corrigee === undefined) return origine;
    valeursFichier[String(i)] = origine;
    return corrigee;
  });
  return {
    numero,
    valeurs,
    valeursFichier,
    anomalies: apercu.anomalies.filter((a) => a.ligne === numero),
  };
}

/** Lignes fictives, 50 par page, corrections appliquées. */
export function lignesFictives(id: number, page: number, anomalies: boolean): PageLignes {
  const apercu = apercuConnu(id);
  const numeros = anomalies
    ? [...new Set(apercu.anomalies.map((a) => a.ligne))].sort((a, b) => a - b)
    : Array.from({ length: apercu.nbLignes }, (_, i) => i + 2);
  const contenu = numeros.slice(page * 50, page * 50 + 50).map((n) => ligneFictive(apercu, n));
  return {
    content: contenu,
    number: page,
    size: 50,
    totalElements: numeros.length,
    totalPages: Math.max(1, Math.ceil(numeros.length / 50)),
  };
}

/** Correction fictive : un matricule renseigné lève l'anomalie VALEUR_OBLIGATOIRE de sa ligne. */
export function corrigerFictif(id: number, saisies: CorrectionSaisie[]): ApercuImport {
  const apercu = apercuConnu(id);
  const propres = corrections.get(id) ?? new Map<string, string>();
  for (const s of saisies) {
    const origine = valeur(apercu.colonnesFichier[s.colonne] ?? "", s.ligne - 1);
    if (s.valeur.trim() === origine) propres.delete(`${s.ligne}:${s.colonne}`);
    else propres.set(`${s.ligne}:${s.colonne}`, s.valeur.trim());
  }
  corrections.set(id, propres);
  apercu.anomalies = apercu.anomalies.filter((a) => {
    if (a.code !== "VALEUR_OBLIGATOIRE" || a.colonne === null) return true;
    const i = apercu.colonnesFichier.indexOf(a.colonne);
    return !propres.get(`${a.ligne}:${i}`);
  });
  apercu.nbCorrections = propres.size;
  apercu.premieresLignes = apercu.premieresLignes.map((l) => ({
    numero: l.numero,
    valeurs: ligneFictive(apercu, l.numero).valeurs,
  }));
  return structuredClone(apercu);
}

/** Validation fictive : mêmes refus que l'API (import inconnu ou expiré, déjà validé). */
export function validerFictif(id: number, donnees: DonneesValidation): RapportImport {
  const apercu = apercus.get(id);
  const vue = imports.find((x) => x.id === id);
  if (!apercu || !vue) {
    throw new ErreurApi({
      status: 404,
      code: "RESSOURCE_INTROUVABLE",
      title: "Import introuvable",
    });
  }
  if (vue.statut === "VALIDE") {
    throw new ErreurApi({
      status: 409,
      code: "IMPORT_DEJA_VALIDE",
      detail: "Cet import est déjà validé : téléversez de nouveau le fichier.",
    });
  }
  const enAnomalie = new Set(apercu.anomalies.map((a) => a.ligne));
  const exclues = donnees.lignesExclues.filter((n) => !enAnomalie.has(n)).length;
  const importees = apercu.nbLignes - enAnomalie.size - exclues;
  Object.assign(vue, {
    statut: "VALIDE",
    dateValidation: new Date().toISOString().slice(0, 19),
    expireLe: null,
    nbImportees: importees,
    nbExclues: exclues,
  });
  return {
    id,
    lignesLues: apercu.nbLignes,
    importees,
    exclues,
    enAnomalie: enAnomalie.size,
    anomalies: structuredClone(apercu.anomalies),
  };
}

/** Historique fictif, les plus récents d'abord. */
export function importsFictifs(): ImportVue[] {
  return structuredClone(imports);
}
