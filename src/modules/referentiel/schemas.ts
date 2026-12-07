import { z } from "zod";

import type { DonneesNiveau } from "./types";

/**
 * Formulaires « cycle » et « niveau » (CU01). Mêmes contraintes que les requêtes de l'API
 * (EnregistrerCycleRequest, EnregistrerNiveauRequest) : validation de confort, refaite par la
 * Server Function ; l'API reste juge (code déjà utilisé, niveau déjà précédé, boucle).
 * Les champs restent des chaînes (valeurs des contrôles) ; `versDonneesNiveau` les convertit.
 */

const code = z
  .string()
  .trim()
  .min(1, { error: "Saisissez le code." })
  .max(20, { error: "Le code compte au plus 20 caractères." });

const libelle = z
  .string()
  .trim()
  .min(1, { error: "Saisissez le libellé." })
  .max(150, { error: "Le libellé compte au plus 150 caractères." });

const IDENTIFIANT = /^\d+$/;

export const schemaCycle = z.object({ code, libelle });

export const schemaNiveau = z.object({
  code,
  numero: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, { error: "Saisissez un numéro entier." }),
  libelle,
  diplomant: z.boolean(),
  cycleId: z.string().regex(IDENTIFIANT, { error: "Choisissez le cycle." }),
  /** Chaîne vide : sortie de parcours. */
  niveauSuivantId: z.union([z.literal(""), z.string().regex(IDENTIFIANT)]),
});

export type ValeursCycle = z.input<typeof schemaCycle>;
export type ValeursNiveau = z.input<typeof schemaNiveau>;

/** Corps de la requête de l'API à partir d'un formulaire validé. */
export function versDonneesNiveau(valeurs: z.output<typeof schemaNiveau>): DonneesNiveau {
  return {
    code: valeurs.code,
    numero: Number(valeurs.numero),
    libelle: valeurs.libelle,
    diplomant: valeurs.diplomant,
    cycleId: Number(valeurs.cycleId),
    niveauSuivantId: valeurs.niveauSuivantId === "" ? null : Number(valeurs.niveauSuivantId),
  };
}
