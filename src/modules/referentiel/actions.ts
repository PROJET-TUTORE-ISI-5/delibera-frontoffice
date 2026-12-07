"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { enregistrerCycleFictif, enregistrerNiveauFictif, type EchecFictif } from "./fictif";
import {
  schemaCycle,
  schemaNiveau,
  versDonneesNiveau,
  type ValeursCycle,
  type ValeursNiveau,
} from "./schemas";
import type { Cycle, DonneesCycle, DonneesNiveau, Niveau, ResultatReferentiel } from "./types";

/**
 * Server Functions de l'onglet « Structure » (CU01, lot A). Chacune revalide ses entrées, puis
 * l'API décide : permission REFERENTIEL_GERER, école du jeton, codes uniques, un seul précédent
 * par niveau, pas de boucle dans la chaîne des niveaux suivants.
 */

const MESSAGE_CODE_CYCLE = "Ce code est déjà utilisé par un autre cycle de l’école.";
const MESSAGE_CODE_NIVEAU = "Ce code est déjà utilisé par un autre niveau de l’école.";
const MESSAGE_DEJA_PRECEDE = "Ce niveau suit déjà un autre niveau : un niveau n’a qu’un précédent.";
const MESSAGE_BOUCLE = "Ce choix ferait revenir la chaîne des niveaux suivants sur elle-même.";
const INTROUVABLE: ResultatReferentiel = {
  ok: false,
  message: "Ce cycle ou ce niveau n’existe plus. La page a été rechargée.",
};

function surChamp(champ: string, message: string): ResultatReferentiel {
  return { ok: false, message, erreurs: { [champ]: message } };
}

/** Codes d'erreur de l'API (README du module referentiel de delibera-core-api). */
function echec(erreur: unknown): ResultatReferentiel {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  const detail = erreur.probleme.detail;
  switch (erreur.code) {
    case "CODE_CYCLE_DEJA_UTILISE":
      return surChamp("code", MESSAGE_CODE_CYCLE);
    case "CODE_NIVEAU_DEJA_UTILISE":
      return surChamp("code", MESSAGE_CODE_NIVEAU);
    case "NIVEAU_DEJA_PRECEDE":
      return surChamp("niveauSuivantId", detail ?? MESSAGE_DEJA_PRECEDE);
    case "CHAINE_NIVEAUX_EN_BOUCLE":
      return surChamp("niveauSuivantId", detail ?? MESSAGE_BOUCLE);
    case "RESSOURCE_INTROUVABLE":
      return INTROUVABLE;
    default:
      return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
  }
}

const RESULTATS_FICTIFS: Record<EchecFictif, ResultatReferentiel> = {
  INTROUVABLE,
  CODE_CYCLE_PRIS: surChamp("code", MESSAGE_CODE_CYCLE),
  CODE_NIVEAU_PRIS: surChamp("code", MESSAGE_CODE_NIVEAU),
  DEJA_PRECEDE: surChamp("niveauSuivantId", MESSAGE_DEJA_PRECEDE),
  BOUCLE: surChamp("niveauSuivantId", MESSAGE_BOUCLE),
};

const identifiant = z.number().int().nonnegative();

function invalide(issues: z.core.$ZodIssue[]): ResultatReferentiel {
  return {
    ok: false,
    message: "Certaines informations sont invalides.",
    erreurs: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])),
  };
}

/** Création (id null) ou modification d'un cycle. */
export async function enregistrerCycle(
  id: number | null,
  valeurs: ValeursCycle,
): Promise<ResultatReferentiel> {
  const lecture = schemaCycle.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return INTROUVABLE;
  const donnees: DonneesCycle = lecture.data;

  let enregistre: number;
  try {
    if (config.sessionFictive) {
      const resultat = enregistrerCycleFictif(id, donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      enregistre = resultat.id;
    } else if (id === null) {
      enregistre = (await appelerApi<Cycle>("/cycles", { methode: "POST", corps: donnees })).id;
    } else {
      enregistre = (await appelerApi<Cycle>(`/cycles/${id}`, { methode: "PUT", corps: donnees }))
        .id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.referentiel);
  return { ok: true, id: enregistre };
}

/** Création (id null) ou modification d'un niveau, niveau suivant compris. */
export async function enregistrerNiveau(
  id: number | null,
  valeurs: ValeursNiveau,
): Promise<ResultatReferentiel> {
  const lecture = schemaNiveau.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return INTROUVABLE;
  const donnees: DonneesNiveau = versDonneesNiveau(lecture.data);

  let enregistre: number;
  try {
    if (config.sessionFictive) {
      const resultat = enregistrerNiveauFictif(id, donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      enregistre = resultat.id;
    } else if (id === null) {
      enregistre = (await appelerApi<Niveau>("/niveaux", { methode: "POST", corps: donnees })).id;
    } else {
      enregistre = (await appelerApi<Niveau>(`/niveaux/${id}`, { methode: "PUT", corps: donnees }))
        .id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.referentiel);
  return { ok: true, id: enregistre };
}
