import { z } from "zod";

import { cleMessage } from "@/i18n/cles";

/**
 * Validation des formulaires du module M1, côté navigateur (confort) et côté Server Function
 * (sécurité). Les règles métier restent vérifiées par l'API : ces schémas n'en ajoutent pas.
 * Les messages sont des clés du catalogue (« validation », décision 0018), traduites à l'affichage.
 */

/** BNF05 : 10 caractères au minimum (valeur configurable côté API ; ce minimum n'est qu'un confort). */
export const LONGUEUR_MIN_MOT_DE_PASSE = 10;

export const schemaConnexion = z.object({
  email: z.email({ error: "validation.emailInvalide" }).trim().toLowerCase(),
  motDePasse: z.string().min(1, { error: "validation.motDePasseRequis" }),
});
export type DonneesConnexion = z.infer<typeof schemaConnexion>;

export const schemaCode = z.object({
  code: z.string().regex(/^\d{6}$/, { error: "validation.code6Chiffres" }),
});

export const schemaDemandeReinitialisation = z.object({
  email: z.email({ error: "validation.emailInvalide" }).trim().toLowerCase(),
});

/**
 * Critères affichés sous le champ « Nouveau mot de passe » (maquettes « Nouveau mot de passe » et
 * « Première connexion – mot de passe »). [Proposition] à aligner sur la politique de l'API (BNF05).
 * Libellés : « securite.motDePasse.criteres.<cle> » du catalogue.
 */
export const CRITERES_MOT_DE_PASSE = [
  {
    cle: "longueur",
    respecte: (m: string) => m.length >= LONGUEUR_MIN_MOT_DE_PASSE,
  },
  {
    cle: "casse",
    respecte: (m: string) => /\p{Lu}/u.test(m) && /\p{Ll}/u.test(m),
  },
  { cle: "chiffre", respecte: (m: string) => /\d/.test(m) },
] as const;

export type NiveauMotDePasse = "vide" | "faible" | "moyen" | "robuste";

/**
 * Indication de robustesse pour l'utilisateur (jauge sous le champ) : nombre de critères remplis.
 * Ce n'est qu'une aide à la saisie : l'API reste seule juge de la politique de mot de passe.
 */
export function evaluerMotDePasse(motDePasse: string): {
  niveau: NiveauMotDePasse;
  criteres: Record<(typeof CRITERES_MOT_DE_PASSE)[number]["cle"], boolean>;
} {
  const criteres = Object.fromEntries(
    CRITERES_MOT_DE_PASSE.map((c) => [c.cle, c.respecte(motDePasse)]),
  ) as Record<(typeof CRITERES_MOT_DE_PASSE)[number]["cle"], boolean>;
  const remplis = Object.values(criteres).filter(Boolean).length;
  const niveau: NiveauMotDePasse =
    motDePasse.length === 0
      ? "vide"
      : remplis === CRITERES_MOT_DE_PASSE.length
        ? "robuste"
        : remplis === CRITERES_MOT_DE_PASSE.length - 1
          ? "moyen"
          : "faible";
  return { niveau, criteres };
}

/** « Mon compte » : mot de passe actuel, vérifié par l'API (PUT /moi/mot-de-passe). */
export const schemaMotDePasseActuel = z.object({
  motDePasseActuel: z.string().min(1, { error: "validation.motDePasseActuelRequis" }),
});

export const schemaNouveauMotDePasse = z
  .object({
    motDePasse: z
      .string()
      .min(LONGUEUR_MIN_MOT_DE_PASSE, {
        error: cleMessage("validation.auMoinsCaracteres", { min: LONGUEUR_MIN_MOT_DE_PASSE }),
      })
      .refine((m) => CRITERES_MOT_DE_PASSE.every((c) => c.respecte(m)), {
        error: "validation.motDePasseCriteres",
      }),
    confirmation: z.string(),
  })
  .refine((d) => d.motDePasse === d.confirmation, {
    error: "validation.motsDePasseDifferents",
    path: ["confirmation"],
  });
