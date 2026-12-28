import type { CodePermission } from "@/lib/permissions";

import type { StatutImport, TypeDonnees } from "./types";

/** Présentation des types de données (libellés de l'API, résumé des colonnes des modèles). */
export const TYPES: Readonly<
  Record<TypeDonnees, { libelle: string; description: string; permission: CodePermission }>
> = {
  ETUDIANTS_INSCRIPTIONS: {
    libelle: "importation.libelles.types.ETUDIANTS_INSCRIPTIONS.libelle",
    description: "importation.libelles.types.ETUDIANTS_INSCRIPTIONS.description",
    permission: "DONNEES_IMPORTER",
  },
  MAQUETTE: {
    libelle: "importation.libelles.types.MAQUETTE.libelle",
    description: "importation.libelles.types.MAQUETTE.description",
    permission: "DONNEES_IMPORTER",
  },
  INSCRIPTIONS_PEDAGOGIQUES: {
    libelle: "importation.libelles.types.INSCRIPTIONS_PEDAGOGIQUES.libelle",
    description: "importation.libelles.types.INSCRIPTIONS_PEDAGOGIQUES.description",
    permission: "DONNEES_IMPORTER",
  },
  NOTES: {
    libelle: "importation.libelles.types.NOTES.libelle",
    description: "importation.libelles.types.NOTES.description",
    permission: "DONNEES_IMPORTER",
  },
  NOTES_RATTRAPAGE: {
    libelle: "importation.libelles.types.NOTES_RATTRAPAGE.libelle",
    description: "importation.libelles.types.NOTES_RATTRAPAGE.description",
    permission: "RATTRAPAGE_SAISIR",
  },
  ACQUIS: {
    libelle: "importation.libelles.types.ACQUIS.libelle",
    description: "importation.libelles.types.ACQUIS.description",
    permission: "DONNEES_IMPORTER",
  },
};

export const STATUTS: Readonly<Record<StatutImport, string>> = {
  EN_ATTENTE: "importation.libelles.statuts.EN_ATTENTE",
  VALIDE: "importation.libelles.statuts.VALIDE",
};

/**
 * Unité des lignes importées (boutons et rapport) : « oui » pour des notes, « non » pour des
 * lignes. Valeur de l'argument `notes` des messages (décision 0019).
 */
export function unite(type: TypeDonnees): "oui" | "non" {
  return type === "NOTES" || type === "NOTES_RATTRAPAGE" ? "oui" : "non";
}
