"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  creerRoleFictif,
  dupliquerRoleFictif,
  modifierRoleFictif,
  supprimerRoleFictif,
  type EchecFictif,
} from "./fictif";
import {
  schemaCopie,
  schemaNouveauRole,
  schemaRole,
  type ValeursCopie,
  type ValeursNouveauRole,
  type ValeursRole,
} from "./schemas";
import type { ResultatRole, RoleResponse } from "./types";

/**
 * Server Functions de l'écran « Rôles et permissions » (CU16). Chacune revalide ses entrées, puis
 * l'API décide : permission ROLE_GERER, école du jeton, code déjà utilisé, rôle prédéfini non
 * modifiable, rôle attribué non supprimable, ECOLE_GERER refusée, journal d'audit. Contrat :
 * SPEC.md du module, section 4.
 */

/** Code de l'API quand un autre rôle (de l'école ou prédéfini) porte déjà ce code. */
const CODE_DEJA_UTILISE = "CODE_ROLE_DEJA_UTILISE";
const MESSAGE_CODE_PRIS = "Ce code est déjà utilisé par un autre rôle.";

const MESSAGES_FICTIFS: Record<EchecFictif, ResultatRole> = {
  INTROUVABLE: { ok: false, message: "Ce rôle est introuvable." },
  PREDEFINI: {
    ok: false,
    message: "Un rôle prédéfini est en lecture seule : dupliquez-le pour créer une variante.",
  },
  CODE_PRIS: { ok: false, message: MESSAGE_CODE_PRIS, erreurs: { code: MESSAGE_CODE_PRIS } },
  ATTRIBUE: {
    ok: false,
    message: "Ce rôle est encore attribué : retirez-le des comptes avant de le supprimer.",
  },
};

const identifiant = z.number().int().nonnegative();

function invalide(issues: readonly z.core.$ZodIssue[]): ResultatRole {
  return {
    ok: false,
    message: "Certaines informations sont invalides.",
    erreurs: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])),
  };
}

function echec(erreur: unknown): ResultatRole {
  if (estErreurApi(erreur)) {
    if (erreur.code === CODE_DEJA_UTILISE) {
      return {
        ok: false,
        message: erreur.messageUtilisateur,
        erreurs: { code: erreur.messageUtilisateur },
      };
    }
    return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
}

/** Crée un rôle personnalisé dans l'école : POST /roles { code, libelle, permissions }. */
export async function creerRole(valeurs: ValeursNouveauRole): Promise<ResultatRole> {
  const lecture = schemaNouveauRole.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;

  let id: number;
  try {
    if (config.sessionFictive) {
      const role = creerRoleFictif(donnees);
      if (role === "CODE_PRIS") return MESSAGES_FICTIFS.CODE_PRIS;
      id = role.id;
    } else {
      id = (await appelerApi<RoleResponse>("/roles", { methode: "POST", corps: donnees })).id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true, id };
}

/** Remplace le libellé et les permissions d'un rôle de l'école : PUT /roles/{id}. */
export async function modifierRole(id: number, valeurs: ValeursRole): Promise<ResultatRole> {
  if (!identifiant.safeParse(id).success) return MESSAGES_FICTIFS.INTROUVABLE;
  const lecture = schemaRole.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;

  try {
    if (config.sessionFictive) {
      const refus = modifierRoleFictif(id, donnees);
      if (refus) return MESSAGES_FICTIFS[refus];
    } else {
      await appelerApi<RoleResponse>(`/roles/${id}`, { methode: "PUT", corps: donnees });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true, id };
}

/**
 * Copie un rôle visible (prédéfini ou de l'école) sous un nouveau code :
 * POST /roles/{id}/duplication { code, libelle }. Renvoie l'identifiant de la copie.
 */
export async function dupliquerRole(id: number, valeurs: ValeursCopie): Promise<ResultatRole> {
  if (!identifiant.safeParse(id).success) return MESSAGES_FICTIFS.INTROUVABLE;
  const lecture = schemaCopie.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;

  let copie: number;
  try {
    if (config.sessionFictive) {
      const role = dupliquerRoleFictif(id, donnees);
      if (typeof role === "string") return MESSAGES_FICTIFS[role];
      copie = role.id;
    } else {
      copie = (
        await appelerApi<RoleResponse>(`/roles/${id}/duplication`, {
          methode: "POST",
          corps: donnees,
        })
      ).id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true, id: copie };
}

/**
 * Supprime un rôle de l'école : DELETE /roles/{id}. L'API refuse (ROLE_ATTRIBUE) tant qu'une
 * affectation, même échue, le porte.
 */
export async function supprimerRole(id: number): Promise<ResultatRole> {
  if (!identifiant.safeParse(id).success) return MESSAGES_FICTIFS.INTROUVABLE;
  try {
    if (config.sessionFictive) {
      const refus = supprimerRoleFictif(id);
      if (refus) return MESSAGES_FICTIFS[refus];
    } else {
      await appelerApi(`/roles/${id}`, { methode: "DELETE" });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true };
}
