import { z } from "zod";

import { cleMessage } from "@/i18n/cles";

/**
 * Formulaires des rôles (CU16) : validés dans le navigateur et dans la Server Function. Longueurs
 * reprises de l'API (CreerRoleRequete : code 40, libellé 100) ; l'API reste juge (code déjà
 * utilisé, permission inconnue, rôle prédéfini).
 */

const libelle = z
  .string()
  .trim()
  .min(1, "validation.libelleRoleRequis")
  .max(100, cleMessage("validation.libelleMax", { max: 100 }));

// L'API met le code en majuscules : le client fait de même pour l'afficher tel qu'il sera.
const code = z
  .string()
  .trim()
  .min(1, "validation.codeRoleRequis")
  .max(40, cleMessage("validation.codeMax", { max: 40 }))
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
