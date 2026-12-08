"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  activerJeuFictif,
  activerRegleFictive,
  creerJeuFictif,
  creerRegleFictive,
  modifierJeuFictif,
  modifierRegleFictive,
  nouvelleVersionJeuFictive,
  nouvelleVersionRegleFictive,
} from "./fictif";
import {
  schemaParametres,
  schemaRegle,
  versParametresRequete,
  versRegleRequete,
  type ValeursParametres,
  type ValeursRegle,
} from "./schemas";
import type {
  CibleEnregistrement,
  EnregistrerParametresRequete,
  EnregistrerRegleRequete,
  JeuParametresVue,
  NouvelleVersionParametresRequete,
  NouvelleVersionRegleRequete,
  ReglePassageVue,
  ResultatRegles,
} from "./types";

/**
 * Server Functions de M4 (CU02, CU13). Chacune revalide ses entrées, puis l'API décide :
 * permission, école du jeton, cohérence des conditions et des notes, versions (T09). Routes et
 * codes d'erreur **proposés** (SPEC.md § 4 et § 5) ; la session fictive lève les mêmes erreurs.
 */

const MESSAGE_INVALIDE = "Certaines informations sont invalides.";

type Traduction = { champ?: string; message: string; detail?: true };

/** Codes d'erreur proposés à l'API (SPEC.md § 5). */
const TRADUCTIONS: Readonly<Partial<Record<string, Traduction>>> = {
  // Règles
  CODE_REGLE_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par une autre règle de l’école.",
  },
  FILIERE_NE_COUVRE_PAS_NIVEAU: {
    champ: "filiereId",
    message: "La filière ne couvre pas le niveau de départ.",
    detail: true,
  },
  SPECIALITE_HORS_FILIERE: {
    champ: "filiereId",
    message: "La spécialité n’appartient pas à la filière.",
    detail: true,
  },
  CONDITIONS_OBLIGATOIRES: { message: "Ajoutez au moins une condition." },
  CONDITION_INCOMPLETE: { message: "Une condition est incomplète.", detail: true },
  SEUIL_LIMITE_INVALIDE: {
    message: "Un seuil limite doit rester en deçà de la valeur de sa condition.",
    detail: true,
  },
  SEUIL_LIMITE_SANS_DEROGATION: {
    message: "Un seuil limite ne vaut que pour une condition dérogeable.",
    detail: true,
  },
  REGLE_NON_MODIFIABLE: {
    message: "Cette version ne se modifie plus : la page a été rechargée.",
    detail: true,
  },
  REGLE_NON_ACTIVABLE: { message: "Seul un brouillon s’active.", detail: true },
  // Paramètres
  NOTE_ELIMINATOIRE_INVALIDE: {
    champ: "noteEliminatoire",
    message: "La note éliminatoire doit être inférieure à la note de validation.",
  },
  PORTEE_INVALIDE: { message: "La portée du jeu est invalide.", detail: true },
  PORTEE_DEJA_COUVERTE: {
    message: "Un jeu existe déjà pour cette portée et cette année.",
    detail: true,
  },
  PARAMETRES_NON_MODIFIABLES: {
    message: "Ce jeu est figé par une délibération : la page a été rechargée.",
    detail: true,
  },
  PARAMETRES_NON_ACTIVABLES: { message: "Seul un brouillon s’active.", detail: true },
  // Les deux
  BROUILLON_EXISTANT: { message: "Une nouvelle version est déjà en brouillon.", detail: true },
  RESSOURCE_INTROUVABLE: {
    message: "Cet élément n’existe plus. La page a été rechargée.",
    detail: true,
  },
};

/** « conditions[0].seuilLimite » (Spring) → « conditions.0.seuilLimite » (React Hook Form). */
function cheminFormulaire(champ: string): string {
  return champ.replace(/\[(\d+)\]/g, ".$1");
}

function echec(erreur: unknown): Extract<ResultatRegles, { ok: false }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  const traduction = erreur.code ? TRADUCTIONS[erreur.code] : undefined;
  if (traduction) {
    const message = traduction.detail
      ? (erreur.probleme.detail ?? traduction.message)
      : traduction.message;
    return traduction.champ
      ? { ok: false, message, erreurs: { [traduction.champ]: message } }
      : { ok: false, message };
  }
  const erreurs = Object.fromEntries(
    Object.entries(erreur.erreursParChamp).map(([champ, m]) => [cheminFormulaire(champ), m]),
  );
  if (erreur.status === 400) return { ok: false, message: MESSAGE_INVALIDE, erreurs };
  return { ok: false, message: erreur.messageUtilisateur, erreurs };
}

function invalide(issues: z.core.$ZodIssue[]): ResultatRegles {
  return {
    ok: false,
    message: MESSAGE_INVALIDE,
    erreurs: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])),
  };
}

const schemaCible = z.discriminatedUnion("type", [
  z.object({ type: z.literal("creation") }),
  z.object({ type: z.literal("modification"), id: z.number().int().nonnegative() }),
  z.object({ type: z.literal("nouvelle-version"), id: z.number().int().nonnegative() }),
]);

type Operations<C, N, V extends { id: number }> = {
  creer: (corps: C) => Promise<V>;
  modifier: (id: number, corps: C) => Promise<V>;
  nouvelleVersion: (id: number, corps: N) => Promise<V>;
  activer: (id: number) => Promise<V>;
};

/**
 * Enregistre (création, modification sur place ou nouvelle version), puis active si demandé.
 * Si l'activation échoue, le brouillon reste enregistré : son identifiant est renvoyé avec le
 * refus, pour que l'écran le reprenne au lieu d'en créer un second.
 */
async function enregistrer<C, N, V extends { id: number }>(
  cible: CibleEnregistrement,
  corps: C,
  versNouvelleVersion: (corps: C) => N,
  activer: boolean,
  operations: Operations<C, N, V>,
  page: string,
  /** « la règle ne peut pas être activée » : début du message d'un refus d'activation. */
  refusActivation: string,
): Promise<ResultatRegles> {
  let id: number;
  try {
    if (cible.type === "creation") id = (await operations.creer(corps)).id;
    else if (cible.type === "modification") id = (await operations.modifier(cible.id, corps)).id;
    else id = (await operations.nouvelleVersion(cible.id, versNouvelleVersion(corps))).id;
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 404) revalidatePath(page, "layout");
    return echec(erreur);
  }
  revalidatePath(page, "layout");
  if (!activer) return { ok: true, id };
  try {
    await operations.activer(id);
  } catch (erreur) {
    const refus = echec(erreur);
    return {
      ...refus,
      id,
      message: `Le brouillon est enregistré, mais ${refusActivation} : ${refus.message}`,
    };
  }
  revalidatePath(page, "layout");
  return { ok: true, id };
}

// --- Règles de passage (CU02) ---

const API_REGLES: Operations<
  EnregistrerRegleRequete,
  NouvelleVersionRegleRequete,
  ReglePassageVue
> = {
  creer: async (corps) =>
    config.sessionFictive
      ? creerRegleFictive(corps)
      : appelerApi<ReglePassageVue>("/regles-passage", { methode: "POST", corps }),
  modifier: async (id, corps) =>
    config.sessionFictive
      ? modifierRegleFictive(id, corps)
      : appelerApi<ReglePassageVue>(`/regles-passage/${id}`, { methode: "PUT", corps }),
  nouvelleVersion: async (id, corps) =>
    config.sessionFictive
      ? nouvelleVersionRegleFictive(id, corps)
      : appelerApi<ReglePassageVue>(`/regles-passage/${id}/nouvelle-version`, {
          methode: "POST",
          corps,
        }),
  activer: async (id) =>
    config.sessionFictive
      ? activerRegleFictive(id)
      : appelerApi<ReglePassageVue>(`/regles-passage/${id}/activation`, { methode: "POST" }),
};

/** Le code et la portée d'une règle ne changent pas d'une version à l'autre. */
function versNouvelleVersionRegle({
  libelle,
  dateEffet,
  combinaison,
  conditions,
}: EnregistrerRegleRequete): NouvelleVersionRegleRequete {
  return { libelle, dateEffet, combinaison, conditions };
}

/** Enregistre une règle de passage (brouillon), puis l'active si `activer`. */
export async function enregistrerRegle(
  cible: CibleEnregistrement,
  valeurs: ValeursRegle,
  activer: boolean,
): Promise<ResultatRegles> {
  const lectureCible = schemaCible.safeParse(cible);
  if (!lectureCible.success) return { ok: false, message: "Cette règle est introuvable." };
  const lecture = schemaRegle.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  return enregistrer(
    lectureCible.data,
    versRegleRequete(lecture.data),
    versNouvelleVersionRegle,
    activer === true,
    API_REGLES,
    ROUTES.regles,
    "la règle ne peut pas être activée",
  );
}

// --- Paramètres de délibération (CU13) ---

const API_PARAMETRES: Operations<
  EnregistrerParametresRequete,
  NouvelleVersionParametresRequete,
  JeuParametresVue
> = {
  creer: async (corps) =>
    config.sessionFictive
      ? creerJeuFictif(corps)
      : appelerApi<JeuParametresVue>("/parametres-deliberation", { methode: "POST", corps }),
  modifier: async (id, corps) =>
    config.sessionFictive
      ? modifierJeuFictif(id, corps)
      : appelerApi<JeuParametresVue>(`/parametres-deliberation/${id}`, { methode: "PUT", corps }),
  nouvelleVersion: async (id, corps) =>
    config.sessionFictive
      ? nouvelleVersionJeuFictive(id, corps)
      : appelerApi<JeuParametresVue>(`/parametres-deliberation/${id}/nouvelle-version`, {
          methode: "POST",
          corps,
        }),
  activer: async (id) =>
    config.sessionFictive
      ? activerJeuFictif(id)
      : appelerApi<JeuParametresVue>(`/parametres-deliberation/${id}/activation`, {
          methode: "POST",
        }),
};

/** La portée d'un jeu ne change pas d'une version à l'autre. */
function versNouvelleVersionParametres({
  anneeId: _annee,
  portee: _portee,
  cycleId: _cycle,
  niveauId: _niveau,
  ...reglages
}: EnregistrerParametresRequete): NouvelleVersionParametresRequete {
  return reglages;
}

/** Enregistre un jeu de paramètres (brouillon ou jeu modifiable), puis l'active si `activer`. */
export async function enregistrerJeuParametres(
  cible: CibleEnregistrement,
  valeurs: ValeursParametres,
  activer: boolean,
): Promise<ResultatRegles> {
  const lectureCible = schemaCible.safeParse(cible);
  if (!lectureCible.success) return { ok: false, message: "Ce jeu de paramètres est introuvable." };
  const lecture = schemaParametres.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  return enregistrer(
    lectureCible.data,
    versParametresRequete(lecture.data),
    versNouvelleVersionParametres,
    activer === true,
    API_PARAMETRES,
    ROUTES.parametres,
    "le jeu ne peut pas être activé",
  );
}
