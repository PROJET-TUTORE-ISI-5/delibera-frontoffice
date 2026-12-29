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
  .min(1, { error: "ecoles.validation.saisissezNomEcole" })
  .max(150, { error: "ecoles.validation.nomCompte150Caracteres" });

const sigle = z
  .string()
  .trim()
  .min(2, { error: "ecoles.validation.sigleCompte212" })
  .max(12, { error: "ecoles.validation.sigleCompte212" });

const fuseauHoraire = z
  .string()
  .trim()
  .min(1, { error: "ecoles.validation.choisissezFuseauHoraire" })
  .max(64);

/** Administrateur de l'école : création, invitation ou remplacement (AdministrateurRequete). */
export const schemaAdministrateur = z.object({
  prenom: z
    .string()
    .trim()
    .min(1, { error: "ecoles.validation.saisissezPrenom" })
    .max(100, { error: "ecoles.validation.prenomCompte100Caracteres" }),
  nom: z
    .string()
    .trim()
    .min(1, { error: "ecoles.validation.saisissezNom" })
    .max(100, { error: "ecoles.validation.nomCompte100Caracteres" }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, { error: "ecoles.validation.adresseCompte254Caracteres" })
    .pipe(z.email({ error: "ecoles.validation.saisissezAdresseEMail" })),
});

export type ValeursAdministrateur = z.input<typeof schemaAdministrateur>;

export const schemaNouvelleEcole = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{2,20}$/, { error: "ecoles.validation.t220LettresChiffres" }),
  nom,
  sigle,
  fuseauHoraire,
  doubleAuthentification: z.boolean(),
  administrateur: schemaAdministrateur,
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
    .min(1, { error: "ecoles.validation.saisissezMotifSuspension" })
    .max(500, { error: "ecoles.validation.motifCompte500Caracteres" }),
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
