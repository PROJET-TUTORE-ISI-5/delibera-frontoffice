import { z } from "zod";

import type { DonneesNouvelleEcole } from "./types";

/**
 * Formulaires de la console (CU15). Mêmes contraintes que les requêtes de l'API
 * (CreerEcoleRequete, AdministrateurRequete, SuspensionRequete) : validation de confort, refaite
 * par la Server Function ; l'API reste juge (code ou adresse déjà pris, fuseau inconnu).
 */

const nom = z
  .string()
  .trim()
  .min(1, { error: "Saisissez le nom de l’école." })
  .max(150, { error: "Le nom compte 150 caractères au plus." });

const sigle = z
  .string()
  .trim()
  .min(2, { error: "Le sigle compte de 2 à 12 caractères." })
  .max(12, { error: "Le sigle compte de 2 à 12 caractères." });

const fuseauHoraire = z.string().trim().min(1, { error: "Choisissez le fuseau horaire." }).max(64);

export const schemaNouvelleEcole = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{2,20}$/, { error: "De 2 à 20 lettres, chiffres, - ou _." }),
  nom,
  sigle,
  fuseauHoraire,
  doubleAuthentification: z.boolean(),
  administrateur: z.object({
    prenom: z
      .string()
      .trim()
      .min(1, { error: "Saisissez le prénom." })
      .max(100, { error: "Le prénom compte 100 caractères au plus." }),
    nom: z
      .string()
      .trim()
      .min(1, { error: "Saisissez le nom." })
      .max(100, { error: "Le nom compte 100 caractères au plus." }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, { error: "L’adresse compte 254 caractères au plus." })
      .pipe(z.email({ error: "Saisissez une adresse e-mail valide." })),
  }),
});

export type ValeursNouvelleEcole = z.input<typeof schemaNouvelleEcole>;

/** Champs de la première étape (l'école) ; la seconde porte sur l'administrateur. */
export const CHAMPS_ETAPE_ECOLE = [
  "code",
  "nom",
  "sigle",
  "fuseauHoraire",
  "doubleAuthentification",
] as const;

export function versDonneesNouvelleEcole(
  valeurs: z.output<typeof schemaNouvelleEcole>,
): DonneesNouvelleEcole {
  return { ...valeurs, code: valeurs.code.toUpperCase() };
}

export const schemaSuspension = z.object({
  motif: z
    .string()
    .trim()
    .min(1, { error: "Saisissez le motif de la suspension." })
    .max(500, { error: "Le motif compte 500 caractères au plus." }),
});

export type ValeursSuspension = z.input<typeof schemaSuspension>;

/** Modification d'une école par la console (ModifierEcoleRequete) : ni code ni sigle. */
export const schemaModificationEcole = z.object({
  nom,
  fuseauHoraire,
  doubleAuthentification: z.boolean(),
});

export type ValeursModificationEcole = z.input<typeof schemaModificationEcole>;

/** Onglet « École » de l'administrateur d'école (ParametrerEcoleRequete) : le code n'y est pas. */
export const schemaReglagesEcole = z.object({
  nom,
  sigle,
  fuseauHoraire,
  doubleAuthentification: z.boolean(),
});

export type ValeursReglagesEcole = z.input<typeof schemaReglagesEcole>;

/**
 * Corps d'un PATCH : seulement les champs qui changent (un champ absent ne change pas, côté API),
 * pour que le journal d'audit ne retienne que les vraies modifications.
 */
export function champsModifies<T extends Record<string, unknown>>(avant: T, apres: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(apres).filter(([champ, valeur]) => valeur !== avant[champ]),
  ) as Partial<T>;
}
