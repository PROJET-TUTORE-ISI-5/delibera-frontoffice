import { z } from "zod";

/**
 * Formulaires des rôles (CU16) : validés dans le navigateur et dans la Server Function. Longueurs
 * reprises de l'API (CreerRoleRequete : code 40, libellé 100) ; l'API reste juge (code déjà
 * utilisé, permission inconnue, rôle prédéfini).
 */

const libelle = z
  .string()
  .trim()
  .min(1, "Saisissez le libellé du rôle.")
  .max(100, "Le libellé ne doit pas dépasser 100 caractères.");

// L'API met le code en majuscules : le client fait de même pour l'afficher tel qu'il sera.
const code = z
  .string()
  .trim()
  .min(1, "Saisissez le code du rôle.")
  .max(40, "Le code ne doit pas dépasser 40 caractères.")
  .transform((c) => c.toUpperCase());

/** Modification d'un rôle de l'école : le code ne change pas. */
export const schemaRole = z.object({
  libelle,
  permissions: z.array(z.string().regex(/^[A-Z_]+$/)).transform((codes) => [...new Set(codes)]),
});

/** Création : un code en plus. */
export const schemaNouveauRole = schemaRole.extend({ code });

/** Copie d'un rôle (prédéfini ou de l'école) : code et libellé de la copie. */
export const schemaCopie = z.object({ code, libelle });

export type ValeursRole = z.input<typeof schemaRole>;
export type ValeursNouveauRole = z.input<typeof schemaNouveauRole>;
export type ValeursCopie = z.input<typeof schemaCopie>;
