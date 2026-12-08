"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { changerStatutFictif, creerEcoleFictive, type EchecFictif } from "./fictif";
import {
  schemaNouvelleEcole,
  schemaSuspension,
  versDonneesNouvelleEcole,
  type ValeursNouvelleEcole,
  type ValeursSuspension,
} from "./schemas";
import type { Ecole, ResultatEcole } from "./types";

/**
 * Server Functions de la console (CU15). Chacune revalide ses entrées, puis l'API décide :
 * permission ECOLE_GERER, code et adresse uniques sur la plateforme, fuseau connu, motif de
 * suspension, journal d'audit.
 */

const MESSAGES = {
  code: "Ce code est déjà utilisé par une autre école.",
  email: "Cette adresse est déjà utilisée par un compte.",
  sigle: "Le sigle compte de 2 à 12 caractères.",
  fuseau: "Ce fuseau horaire est inconnu.",
  motif: "Saisissez le motif de la suspension.",
};

const INTROUVABLE: ResultatEcole = { ok: false, message: "Cette école est introuvable." };

function surChamp(champ: string, message: string): ResultatEcole {
  return { ok: false, message, erreurs: { [champ]: message } };
}

/** Codes d'erreur de l'API (README du module ecole de delibera-core-api). */
function echec(erreur: unknown): ResultatEcole {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  switch (erreur.code) {
    case "CODE_ECOLE_DEJA_UTILISE":
      return surChamp("code", MESSAGES.code);
    case "EMAIL_DEJA_UTILISE":
      return surChamp("administrateur.email", MESSAGES.email);
    case "SIGLE_INVALIDE":
      return surChamp("sigle", erreur.probleme.detail ?? MESSAGES.sigle);
    case "FUSEAU_HORAIRE_INVALIDE":
      return surChamp("fuseauHoraire", erreur.probleme.detail ?? MESSAGES.fuseau);
    case "MOTIF_OBLIGATOIRE":
      return surChamp("motif", erreur.probleme.detail ?? MESSAGES.motif);
    case "RESSOURCE_INTROUVABLE":
      return INTROUVABLE;
    default:
      return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
  }
}

const RESULTATS_FICTIFS: Record<EchecFictif, ResultatEcole> = {
  INTROUVABLE,
  CODE_PRIS: surChamp("code", MESSAGES.code),
  EMAIL_PRIS: surChamp("administrateur.email", MESSAGES.email),
};

const identifiant = z.number().int().nonnegative();

/** Crée l'école, active, et son premier administrateur (lien d'activation de 72 h). */
export async function creerEcole(valeurs: ValeursNouvelleEcole): Promise<ResultatEcole> {
  const lecture = schemaNouvelleEcole.safeParse(valeurs);
  if (!lecture.success) {
    return {
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: Object.fromEntries(lecture.error.issues.map((i) => [i.path.join("."), i.message])),
    };
  }
  const donnees = versDonneesNouvelleEcole(lecture.data);

  let id: number;
  try {
    if (config.sessionFictive) {
      const resultat = creerEcoleFictive(donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      id = resultat.id;
    } else {
      id = (await appelerApi<Ecole>("/ecoles", { methode: "POST", corps: donnees })).id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.ecoles);
  return { ok: true, id };
}

/** Suspend l'école : ses comptes ne se connectent plus, leurs sessions sont fermées. */
export async function suspendreEcole(
  id: number,
  valeurs: ValeursSuspension,
): Promise<ResultatEcole> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  const lecture = schemaSuspension.safeParse(valeurs);
  if (!lecture.success) return surChamp("motif", MESSAGES.motif);
  try {
    if (config.sessionFictive) {
      if (!changerStatutFictif(id, "SUSPENDUE")) return INTROUVABLE;
    } else {
      await appelerApi(`/ecoles/${id}/suspension`, { methode: "POST", corps: lecture.data });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.ecoles);
  return { ok: true };
}

/** Réactive l'école : ses comptes peuvent de nouveau se connecter. */
export async function reactiverEcole(id: number): Promise<ResultatEcole> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  try {
    if (config.sessionFictive) {
      if (!changerStatutFictif(id, "ACTIVE")) return INTROUVABLE;
    } else {
      await appelerApi(`/ecoles/${id}/reactivation`, { methode: "POST" });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.ecoles);
  return { ok: true };
}
