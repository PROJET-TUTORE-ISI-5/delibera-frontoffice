import { z } from "zod";

import {
  NATURES_EVALUATION,
  TYPES_SESSION,
  type CreerFiliereRequete,
  type DonneesClasse,
  type DonneesMaquette,
  type DonneesNiveau,
  type SemestreRequete,
} from "./types";

/**
 * Formulaires « cycle » et « niveau » (CU01). Mêmes contraintes que les requêtes de l'API
 * (EnregistrerCycleRequest, EnregistrerNiveauRequest) : validation de confort, refaite par la
 * Server Function ; l'API reste juge (code déjà utilisé, niveau déjà précédé, boucle).
 * Les champs restent des chaînes (valeurs des contrôles) ; `versDonneesNiveau` les convertit.
 */

const code = z
  .string()
  .trim()
  .min(1, { error: "referentiel.validation.saisissezCode" })
  .max(20, { error: "referentiel.validation.codeComptePlus20" });

const libelle = z
  .string()
  .trim()
  .min(1, { error: "referentiel.validation.saisissezLibelle" })
  .max(150, { error: "referentiel.validation.libelleComptePlus150" });

const IDENTIFIANT = /^\d+$/;

export const schemaCycle = z.object({ code, libelle });

export const schemaNiveau = z.object({
  code,
  numero: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, { error: "referentiel.validation.saisissezNumeroEntier" }),
  libelle,
  diplomant: z.boolean(),
  cycleId: z.string().regex(IDENTIFIANT, { error: "referentiel.validation.choisissezCycle" }),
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

/*
 * Lot B (SPEC.md § 4.2). Contraintes des records de l'API (RequetesReferentiel, VuesReferentiel).
 * Les dates restent des chaînes ISO « aaaa-mm-jj » ; la date de fin suit la date de début
 * (DATES_INVALIDES de l'API, qui reste juge).
 */

const identifiant = (message: string) => z.string().regex(IDENTIFIANT, { error: message });

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

const date = (message: string) => z.string().regex(DATE_ISO, { error: message });

const MESSAGE_DATES = "referentiel.validation.dateFinDoitSuivre";

/** Code et libellé : filière (modification), spécialité (modification), UE, EC. */
export const schemaCodeLibelle = schemaCycle;

export const schemaAnnee = z
  .object({
    code,
    dateDebut: date("referentiel.validation.saisissezDateDebutJj"),
    dateFin: date("referentiel.validation.saisissezDateFinJj"),
  })
  .refine((v) => v.dateDebut < v.dateFin, { path: ["dateFin"], error: MESSAGE_DATES });

export const schemaSemestre = z.object({
  libelle: z
    .string()
    .trim()
    .min(1, { error: "referentiel.validation.saisissezLibelle" })
    .max(100, { error: "referentiel.validation.libelleComptePlus100" }),
  rang: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, { error: "referentiel.validation.saisissezRangEntier", abort: true })
    .refine((v) => Number(v) >= 1, { error: "referentiel.validation.rangCommence1" }),
});

export const schemaSession = z
  .object({
    type: z.enum(TYPES_SESSION, { error: "referentiel.validation.choisissezTypeSession" }),
    dateDebut: date("referentiel.validation.saisissezDateDebutJj"),
    dateFin: date("referentiel.validation.saisissezDateFinJj"),
  })
  .refine((v) => v.dateDebut < v.dateFin, { path: ["dateFin"], error: MESSAGE_DATES });

/** Création et modification d'une filière ; le cycle ne compte qu'à la création. */
export const schemaFiliere = z.object({
  code,
  libelle,
  cycleId: identifiant("referentiel.validation.choisissezCycle"),
  niveauIds: z
    .array(z.string().regex(IDENTIFIANT))
    .min(1, { error: "referentiel.validation.choisissezMoinsNiveauCouvert" }),
});

/** Création d'une spécialité (la filière ne compte qu'à la création). */
export const schemaSpecialite = z.object({
  filiereId: identifiant("referentiel.validation.choisissezFiliere"),
  code,
  libelle,
});

export const schemaClasse = z.object({
  anneeId: identifiant("referentiel.validation.choisissezAnnee"),
  libelle,
  niveauId: identifiant("referentiel.validation.choisissezNiveau"),
  filiereId: identifiant("referentiel.validation.choisissezFiliere"),
  /** Chaîne vide : aucune spécialité. */
  specialiteId: z.union([z.literal(""), z.string().regex(IDENTIFIANT)]),
});

/** Pourcentage saisi « 40 », « 33,33 » ou « 33.33 ». */
const POURCENTAGE = /^\d{1,3}([.,]\d{1,2})?$/;

function nombre(saisie: string): number {
  return Number(saisie.replace(",", "."));
}

export const schemaTypeEvaluation = z.object({
  nature: z.enum(NATURES_EVALUATION, { error: "referentiel.validation.choisissezNature" }),
  libelle: z
    .string()
    .trim()
    .min(1, { error: "referentiel.validation.saisissezLibelle" })
    .max(100, { error: "referentiel.validation.libelleComptePlus100" }),
  pourcentage: z
    .string()
    .trim()
    .regex(POURCENTAGE, { error: "referentiel.validation.saisissezPourcentage40Ou", abort: true })
    .refine((v) => nombre(v) > 0 && nombre(v) <= 100, {
      error: "referentiel.validation.pourcentageComprisEntre0",
    }),
});

export const schemaEnseignement = z.object({
  ecId: identifiant("referentiel.validation.choisissezEc"),
  credits: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, {
      error: "referentiel.validation.saisissezNombreEntierCredits",
      abort: true,
    })
    .refine((v) => Number(v) > 0, { error: "referentiel.validation.creditsPositifs" }),
  typesEvaluation: z
    .array(schemaTypeEvaluation)
    .min(1, { error: "referentiel.validation.ajoutezMoinsTypeEvaluation" }),
});

/**
 * UE de la maquette, entière. La somme des pourcentages hors rattrapage n'est pas contrôlée ici :
 * l'écran la signale, l'API la refuse (POURCENTAGES_INVALIDES).
 */
export const schemaMaquette = z.object({
  ueId: identifiant("referentiel.validation.choisissezUe"),
  niveauId: identifiant("referentiel.validation.choisissezNiveau"),
  semestreId: identifiant("referentiel.validation.choisissezSemestre"),
  obligatoire: z.boolean(),
  filiereIds: z
    .array(z.string().regex(IDENTIFIANT))
    .min(1, { error: "referentiel.validation.choisissezMoinsFiliere" }),
  specialiteIds: z.array(z.string().regex(IDENTIFIANT)),
  enseignements: z
    .array(schemaEnseignement)
    .min(1, { error: "referentiel.validation.ajoutezMoinsEnseignement" }),
});

export type ValeursCodeLibelle = ValeursCycle;
export type ValeursAnnee = z.input<typeof schemaAnnee>;
export type ValeursSemestre = z.input<typeof schemaSemestre>;
export type ValeursSession = z.input<typeof schemaSession>;
export type ValeursFiliere = z.input<typeof schemaFiliere>;
export type ValeursSpecialite = z.input<typeof schemaSpecialite>;
export type ValeursClasse = z.input<typeof schemaClasse>;
export type ValeursTypeEvaluation = z.input<typeof schemaTypeEvaluation>;
export type ValeursEnseignement = z.input<typeof schemaEnseignement>;
export type ValeursMaquette = z.input<typeof schemaMaquette>;

export function versSemestreRequete(valeurs: z.output<typeof schemaSemestre>): SemestreRequete {
  return { libelle: valeurs.libelle, rang: Number(valeurs.rang) };
}

export function versCreerFiliereRequete(
  valeurs: z.output<typeof schemaFiliere>,
): CreerFiliereRequete {
  return {
    code: valeurs.code,
    libelle: valeurs.libelle,
    cycleId: Number(valeurs.cycleId),
    niveauIds: valeurs.niveauIds.map(Number),
  };
}

export function versDonneesClasse(valeurs: z.output<typeof schemaClasse>): DonneesClasse {
  return {
    anneeId: Number(valeurs.anneeId),
    libelle: valeurs.libelle,
    niveauId: Number(valeurs.niveauId),
    filiereId: Number(valeurs.filiereId),
    specialiteId: valeurs.specialiteId === "" ? null : Number(valeurs.specialiteId),
  };
}

export function versDonneesMaquette(valeurs: z.output<typeof schemaMaquette>): DonneesMaquette {
  return {
    ueId: Number(valeurs.ueId),
    niveauId: Number(valeurs.niveauId),
    semestreId: Number(valeurs.semestreId),
    obligatoire: valeurs.obligatoire,
    filiereIds: valeurs.filiereIds.map(Number),
    specialiteIds: valeurs.specialiteIds.map(Number),
    enseignements: valeurs.enseignements.map((e) => ({
      ecId: Number(e.ecId),
      credits: Number(e.credits),
      typesEvaluation: e.typesEvaluation.map((t) => ({
        nature: t.nature,
        libelle: t.libelle,
        pourcentage: nombre(t.pourcentage),
      })),
    })),
  };
}

/**
 * Somme des pourcentages hors rattrapage d'un enseignement en cours de saisie, pour signaler un
 * total différent de 100 (SPEC.md § 3). Les saisies illisibles sont ignorées ; l'API reste juge.
 */
export function totalHorsRattrapage(types: readonly ValeursTypeEvaluation[]): number {
  const centiemes = types
    .filter((t) => t.nature !== "RAT" && POURCENTAGE.test(t.pourcentage.trim()))
    .reduce((somme, t) => somme + Math.round(nombre(t.pourcentage.trim()) * 100), 0);
  return centiemes / 100;
}
