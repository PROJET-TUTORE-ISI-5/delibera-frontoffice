import { z } from "zod";

import { cleMessage } from "@/i18n/cles";

import {
  COMBINAISONS_CC,
  MODES_MOYENNE,
  MODES_RATTRAPAGE,
  OPERATEURS_COMPARAISON,
  OPERATEURS_LOGIQUES,
  PORTEES_PARAMETRES,
  TRAITEMENTS_ABSENCE,
  VARIABLES_REGLE,
  type ConditionRequete,
  type EnregistrerParametresRequete,
  type EnregistrerRegleRequete,
  type OperateurComparaison,
  type ReglagesParametres,
} from "./types";

/**
 * Formulaires de M4. Les champs restent des chaînes (valeurs des contrôles), converties par
 * `versRegleRequete` et `versParametresRequete`. Ces contrôles sont un confort (SPEC.md § 3) :
 * la Server Function les refait, l'API reste juge. Aucune valeur numérique par défaut (BNF02).
 */

const IDENTIFIANT = /^\d{1,15}$/;
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;
/** « 45 », « 12,5 » ou « 12.5 ». */
const DECIMAL = /^\d{1,4}([.,]\d{1,2})?$/;
const ENTIER = /^\d{1,4}$/;

/** « 12,5 » → 12.5. */
export function nombre(saisie: string): number {
  return Number(saisie.trim().replace(",", "."));
}

const identifiant = (message: string) => z.string().regex(IDENTIFIANT, { error: message });
/** Chaîne vide : aucun. */
const identifiantFacultatif = z.union([z.literal(""), z.string().regex(IDENTIFIANT)]);

// --- Règle de passage (CU02) ---

/** Le seuil limite doit rester en deçà de la valeur, du côté où la condition échoue. */
export function seuilLimiteValide(
  operateur: OperateurComparaison,
  valeur: number,
  seuilLimite: number,
): boolean {
  if (operateur === "SUP_EGAL" || operateur === "SUP") return seuilLimite < valeur;
  if (operateur === "INF_EGAL" || operateur === "INF") return seuilLimite > valeur;
  // = : le seuil limite diffère de la valeur et donne le sens de la marge ; ≠ : pas de marge (décision API 0043).
  if (operateur === "EGAL") return seuilLimite !== valeur;
  return false;
}

function messageSeuilLimite(
  operateur: OperateurComparaison,
  seuil: string,
  valeur: string,
): string {
  if (operateur === "DIFFERENT") return "regles.validation.conditionMargeDoncSeuil";
  if (operateur === "EGAL")
    return cleMessage("regles.validation.seuilDoitDifferer", { seuil, valeur });
  return cleMessage(
    operateur.startsWith("SUP")
      ? "regles.validation.seuilDoitEtreInferieur"
      : "regles.validation.seuilDoitEtreSuperieur",
    { seuil, valeur },
  );
}

export const schemaCondition = z
  .object({
    variable: z.union([z.literal(""), z.enum(VARIABLES_REGLE)]),
    operateur: z.union([z.literal(""), z.enum(OPERATEURS_COMPARAISON)]),
    valeur: z.string().trim(),
    derogeable: z.boolean(),
    seuilLimite: z.string().trim(),
    niveauId: identifiantFacultatif,
    ueId: identifiantFacultatif,
  })
  .superRefine((c, ctx) => {
    const signaler = (champ: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [champ], message });
    if (c.variable === "") signaler("variable", "regles.validation.choisissezVariable");
    if (c.variable === "DETTE_NIVEAU" && c.niveauId === "") {
      signaler("niveauId", "regles.validation.conditionIncompleteChoisissezNiveau");
    }
    if (c.variable === "UE_VALIDEE" && c.ueId === "") {
      signaler("ueId", "regles.validation.conditionIncompleteChoisissezUe");
    }
    if (c.operateur === "") signaler("operateur", "regles.validation.choisissezOperateur");
    if (!DECIMAL.test(c.valeur)) {
      signaler(
        "valeur",
        c.valeur === "" ? "regles.validation.saisissezValeur" : "regles.validation.saisissezNombre",
      );
    }
    if (c.seuilLimite === "") return;
    if (!c.derogeable) {
      signaler("seuilLimite", "regles.validation.seuilLimiteVautCondition");
    } else if (!DECIMAL.test(c.seuilLimite)) {
      signaler("seuilLimite", "regles.validation.saisissezNombre");
    } else if (
      c.operateur !== "" &&
      DECIMAL.test(c.valeur) &&
      !seuilLimiteValide(c.operateur, nombre(c.valeur), nombre(c.seuilLimite))
    ) {
      signaler("seuilLimite", messageSeuilLimite(c.operateur, c.seuilLimite, c.valeur));
    }
  });

export const schemaRegle = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{2,30}$/, { error: "regles.validation.t230LettresChiffres" }),
  libelle: z
    .string()
    .trim()
    .min(1, { error: "regles.validation.saisissezLibelle" })
    .max(150, { error: "regles.validation.libelleComptePlus150" }),
  niveauId: identifiant("regles.validation.choisissezNiveauDepart"),
  filiereId: identifiantFacultatif,
  specialiteId: identifiantFacultatif,
  dateEffet: z.string().regex(DATE_ISO, { error: "regles.validation.choisissezDateEffet" }),
  combinaison: z.enum(OPERATEURS_LOGIQUES, { error: "regles.validation.choisissezOuOu" }),
  conditions: z.array(schemaCondition).min(1, { error: "regles.validation.ajoutezMoinsCondition" }),
});

export type ValeursCondition = z.input<typeof schemaCondition>;
export type ValeursRegle = z.input<typeof schemaRegle>;

/** Une condition vide : aucune valeur proposée d'office. */
export function nouvelleCondition(): ValeursCondition {
  return {
    variable: "",
    operateur: "",
    valeur: "",
    derogeable: false,
    seuilLimite: "",
    niveauId: "",
    ueId: "",
  };
}

const facultatif = (id: string) => (id === "" ? null : Number(id));

function versConditionRequete(c: ValeursCondition, i: number): ConditionRequete {
  return {
    ordre: i + 1,
    // Le schéma a déjà refusé une variable ou un opérateur vide.
    variable: c.variable as ConditionRequete["variable"],
    operateur: c.operateur as ConditionRequete["operateur"],
    valeur: nombre(c.valeur),
    derogeable: c.derogeable,
    seuilLimite: c.derogeable && c.seuilLimite !== "" ? nombre(c.seuilLimite) : null,
    niveauId: c.variable === "DETTE_NIVEAU" ? facultatif(c.niveauId) : null,
    ueId: c.variable === "UE_VALIDEE" ? facultatif(c.ueId) : null,
  };
}

export function versRegleRequete(valeurs: z.output<typeof schemaRegle>): EnregistrerRegleRequete {
  return {
    code: valeurs.code.toUpperCase(),
    libelle: valeurs.libelle,
    niveauId: Number(valeurs.niveauId),
    filiereId: facultatif(valeurs.filiereId),
    specialiteId: facultatif(valeurs.specialiteId),
    dateEffet: valeurs.dateEffet,
    combinaison: valeurs.combinaison,
    conditions: valeurs.conditions.map(versConditionRequete),
  };
}

// --- Jeu de paramètres (CU13) ---

const note = (libelle: "noteValidation" | "noteEliminatoire") =>
  z
    .string()
    .trim()
    .regex(DECIMAL, {
      error: cleMessage("regles.validation.saisissezNote", { libelle }),
      abort: true,
    })
    .refine((v) => nombre(v) <= 20, { error: "regles.validation.noteCompriseEntre0" });

const entier = (message: string) => z.string().trim().regex(ENTIER, { error: message });

const choix = <T extends readonly [string, ...string[]]>(valeurs: T, message: string) =>
  z.union([z.literal(""), z.enum(valeurs)]).refine((v) => v !== "", { error: message });

export const schemaParametres = z
  .object({
    anneeId: identifiant("regles.validation.choisissezAnneeAcademique"),
    portee: choix(PORTEES_PARAMETRES, "regles.validation.choisissezTypePortee"),
    cycleId: identifiantFacultatif,
    niveauId: identifiantFacultatif,
    creditsAnnee: entier("regles.validation.saisissezNombreEntierCredits").refine(
      (v) => Number(v) > 0,
      {
        error: "regles.validation.creditsAnneePositifs",
      },
    ),
    noteValidation: note("noteValidation"),
    noteEliminatoire: note("noteEliminatoire"),
    capitalisationEC: z.boolean(),
    modeRattrapage: choix(MODES_RATTRAPAGE, "regles.validation.choisissezModeRattrapage"),
    modeMoyenne: choix(MODES_MOYENNE, "regles.validation.choisissezModeMoyenne"),
    combinaisonCC: choix(
      COMBINAISONS_CC,
      "regles.validation.choisissezCombinaisonControlesContinus",
    ),
    traitementAbsence: choix(TRAITEMENTS_ABSENCE, "regles.validation.choisissezTraitementAbsences"),
    delaiReclamationJours: entier("regles.validation.saisissezNombreEntierJours"),
    historiqueAnnees: entier("regles.validation.saisissezNombreEntierAnnees"),
    presumerCreditsAnterieurs: z.boolean(),
    presumerTroncCommun: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.portee === "CYCLE" && v.cycleId === "") {
      ctx.addIssue({
        code: "custom",
        path: ["cycleId"],
        message: "regles.validation.choisissezCycle",
      });
    }
    if (v.portee === "NIVEAU" && v.niveauId === "") {
      ctx.addIssue({
        code: "custom",
        path: ["niveauId"],
        message: "regles.validation.choisissezNiveau",
      });
    }
    if (
      DECIMAL.test(v.noteValidation) &&
      DECIMAL.test(v.noteEliminatoire) &&
      nombre(v.noteEliminatoire) >= nombre(v.noteValidation)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["noteEliminatoire"],
        message: cleMessage("regles.validation.eliminatoireInferieure", {
          eliminatoire: v.noteEliminatoire,
          validation: v.noteValidation,
        }),
      });
    }
  });

export type ValeursParametres = z.input<typeof schemaParametres>;

/** Réglages d'un jeu, sans sa portée (corps d'une nouvelle version). */
export function versReglages(valeurs: z.output<typeof schemaParametres>): ReglagesParametres {
  return {
    creditsAnnee: Number(valeurs.creditsAnnee),
    noteValidation: nombre(valeurs.noteValidation),
    noteEliminatoire: nombre(valeurs.noteEliminatoire),
    capitalisationEC: valeurs.capitalisationEC,
    // Le schéma a déjà refusé un choix vide.
    modeRattrapage: valeurs.modeRattrapage as ReglagesParametres["modeRattrapage"],
    modeMoyenne: valeurs.modeMoyenne as ReglagesParametres["modeMoyenne"],
    combinaisonCC: valeurs.combinaisonCC as ReglagesParametres["combinaisonCC"],
    traitementAbsence: valeurs.traitementAbsence as ReglagesParametres["traitementAbsence"],
    delaiReclamationJours: Number(valeurs.delaiReclamationJours),
    historiqueAnnees: Number(valeurs.historiqueAnnees),
    presumerCreditsAnterieurs: valeurs.presumerCreditsAnterieurs,
    presumerTroncCommun: valeurs.presumerTroncCommun,
  };
}

export function versParametresRequete(
  valeurs: z.output<typeof schemaParametres>,
): EnregistrerParametresRequete {
  return {
    ...versReglages(valeurs),
    anneeId: Number(valeurs.anneeId),
    portee: valeurs.portee as EnregistrerParametresRequete["portee"],
    cycleId: valeurs.portee === "CYCLE" ? facultatif(valeurs.cycleId) : null,
    niveauId: valeurs.portee === "NIVEAU" ? facultatif(valeurs.niveauId) : null,
  };
}
