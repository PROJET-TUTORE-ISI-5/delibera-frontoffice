import { z } from "zod";

/** Formulaire d'un rôle personnalisé (CU16) : validé dans le navigateur et dans la Server Function. */
export const schemaRole = z.object({
  libelle: z
    .string()
    .trim()
    .min(1, "Saisissez le libellé du rôle.")
    .max(80, "Le libellé ne doit pas dépasser 80 caractères."),
  permissions: z.array(z.string().regex(/^[A-Z_]+$/)).transform((codes) => [...new Set(codes)]),
});

export type ValeursRole = z.input<typeof schemaRole>;
