import type { CodePermission } from "@/lib/permissions";

import type { StatutImport, TypeDonnees } from "./types";

/** Présentation des types de données (libellés de l'API, résumé des colonnes des modèles). */
export const TYPES: Readonly<
  Record<TypeDonnees, { libelle: string; description: string; permission: CodePermission }>
> = {
  ETUDIANTS_INSCRIPTIONS: {
    libelle: "Étudiants et inscriptions",
    description: "Matricule, nom, prénom, niveau, filière, spécialité, classe et statut.",
    permission: "DONNEES_IMPORTER",
  },
  MAQUETTE: {
    libelle: "Maquette pédagogique (UE et EC)",
    description: "Semestres, UE, EC, crédits et évaluations, par niveau et filière.",
    permission: "DONNEES_IMPORTER",
  },
  INSCRIPTIONS_PEDAGOGIQUES: {
    libelle: "Inscriptions aux enseignements",
    description: "Matricule, code EC et motif (normal ou dette).",
    permission: "DONNEES_IMPORTER",
  },
  NOTES: {
    libelle: "Notes de session normale",
    description: "Matricule, code EC, type d’évaluation (CC, TP, SN), note sur 20 et statut.",
    permission: "DONNEES_IMPORTER",
  },
  NOTES_RATTRAPAGE: {
    libelle: "Notes de rattrapage",
    description: "Matricule, code EC, note sur 20 et statut, pour la session de rattrapage.",
    permission: "RATTRAPAGE_SAISIR",
  },
  ACQUIS: {
    libelle: "Acquis antérieurs et équivalences",
    description: "Matricule, code EC, année et crédits acquis, origine.",
    permission: "DONNEES_IMPORTER",
  },
};

export const STATUTS: Readonly<Record<StatutImport, string>> = {
  EN_ATTENTE: "En attente",
  VALIDE: "Validé",
};

/** Unité des lignes importées, pour les boutons et le rapport. */
export function unite(type: TypeDonnees, n: number): string {
  const pluriel = n > 1 ? "s" : "";
  return type === "NOTES" || type === "NOTES_RATTRAPAGE" ? `note${pluriel}` : `ligne${pluriel}`;
}

/** Nombre au format français (espace insécable des milliers). */
export function nombre(n: number): string {
  return n.toLocaleString("fr-FR");
}
