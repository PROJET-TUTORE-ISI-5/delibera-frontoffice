import { z } from "zod";

/**
 * Formulaire « Nouvel utilisateur » / « Modifier le compte ». Validation de confort, refaite par
 * la Server Function ; l'API reste juge (adresse déjà utilisée, rôle inconnu, période…).
 */

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

export const schemaAffectation = z
  .object({
    /**
     * Affectation déjà enregistrée ("" pour une nouvelle) : sert à savoir quoi retirer ou ajouter.
     * Pas `id` : useFieldArray réserve ce nom à la clé de chaque ligne.
     */
    affectationId: z.string(),
    roleId: z.string().min(1, { error: "validation.roleRequis" }),
    typePerimetre: z.enum(["ECOLE", "CYCLE", "NIVEAU"]),
    perimetreId: z.string(),
    debut: z.string().regex(DATE_ISO, { error: "validation.debutFormat" }),
    fin: z.union([
      z.literal(""),
      z.string().regex(DATE_ISO, { error: "validation.finFormat" }),
    ]),
  })
  .refine((a) => a.typePerimetre === "ECOLE" || a.perimetreId !== "", {
    error: "validation.perimetreRequis",
    path: ["perimetreId"],
  })
  .refine((a) => !a.fin || a.fin >= a.debut, {
    error: "validation.finApresDebut",
    path: ["fin"],
  });

export const schemaCompte = z.object({
  prenom: z.string().trim().min(1, { error: "validation.prenomRequis" }).max(100),
  nom: z.string().trim().min(1, { error: "validation.nomRequis" }).max(100),
  // Espaces et majuscules retirés avant le contrôle de format (copier-coller d'une adresse).
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "validation.emailInvalide" })),
  affectations: z.array(schemaAffectation),
});

export type ValeursCompte = z.input<typeof schemaCompte>;
export type ValeursAffectation = z.input<typeof schemaAffectation>;

export function affectationVide(aujourdhui: string): ValeursAffectation {
  return {
    affectationId: "",
    roleId: "",
    typePerimetre: "ECOLE",
    perimetreId: "",
    debut: aujourdhui,
    fin: "",
  };
}
