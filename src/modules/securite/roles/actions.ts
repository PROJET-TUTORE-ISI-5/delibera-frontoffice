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
import { schemaRole, type ValeursRole } from "./schemas";
import type { ResultatRole, RoleResponse } from "./types";

/**
 * Server Functions de l'écran « Rôles et permissions » (CU16). Chacune revalide ses entrées, puis
 * l'API décide : permission ROLE_GERER, école du jeton, rôle prédéfini non modifiable, rôle
 * attribué non supprimable, ECOLE_GERER refusée, journal d'audit. Routes [Proposition] : SPEC.md
 * du module, section 4.
 */

/** Code de l'API quand le libellé appartient déjà à un rôle de l'école [Proposition]. */
const LIBELLE_DEJA_UTILISE = "ROLE_LIBELLE_DEJA_UTILISE";
const MESSAGE_LIBELLE_PRIS = "Un rôle de l’école porte déjà ce libellé.";

const MESSAGES_FICTIFS: Record<EchecFictif, ResultatRole> = {
  INTROUVABLE: { ok: false, message: "Ce rôle est introuvable." },
  PREDEFINI: { ok: false, message: "Un rôle prédéfini ne se modifie pas : dupliquez-le." },
  LIBELLE_PRIS: {
    ok: false,
    message: MESSAGE_LIBELLE_PRIS,
    erreurs: { libelle: MESSAGE_LIBELLE_PRIS },
  },
  ATTRIBUE: {
    ok: false,
    message: "Ce rôle est encore attribué à des comptes : retirez-le d’abord de ces comptes.",
  },
};

const identifiant = z.number().int().nonnegative();

function echec(erreur: unknown): ResultatRole {
  if (estErreurApi(erreur)) {
    if (erreur.code === LIBELLE_DEJA_UTILISE) return MESSAGES_FICTIFS.LIBELLE_PRIS;
    return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
}

/** Création (id null) ou modification d'un rôle personnalisé. */
export async function enregistrerRole(
  id: number | null,
  valeurs: ValeursRole,
): Promise<ResultatRole> {
  const lecture = schemaRole.safeParse(valeurs);
  if (!lecture.success) {
    return {
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: Object.fromEntries(lecture.error.issues.map((i) => [i.path.join("."), i.message])),
    };
  }
  if (id !== null && !identifiant.safeParse(id).success) return MESSAGES_FICTIFS.INTROUVABLE;
  const donnees = lecture.data;

  let idCree: number | undefined;
  try {
    if (config.sessionFictive) {
      if (id === null) {
        const role = creerRoleFictif(donnees);
        if (!role) return MESSAGES_FICTIFS.LIBELLE_PRIS;
        idCree = role.id;
      } else {
        const refus = modifierRoleFictif(id, donnees);
        if (refus) return MESSAGES_FICTIFS[refus];
      }
    } else if (id === null) {
      idCree = (await appelerApi<RoleResponse>("/roles", { methode: "POST", corps: donnees })).id;
    } else {
      await appelerApi(`/roles/${id}`, { methode: "PUT", corps: donnees });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true, id: idCree };
}

/** Copie modifiable d'un rôle (prédéfini ou non) ; renvoie l'identifiant de la copie. */
export async function dupliquerRole(id: number): Promise<ResultatRole> {
  if (!identifiant.safeParse(id).success) return MESSAGES_FICTIFS.INTROUVABLE;
  let copie: number;
  try {
    if (config.sessionFictive) {
      const role = dupliquerRoleFictif(id);
      if (!role) return MESSAGES_FICTIFS.INTROUVABLE;
      copie = role.id;
    } else {
      copie = (await appelerApi<RoleResponse>(`/roles/${id}/duplication`, { methode: "POST" })).id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true, id: copie };
}

/** Supprime un rôle personnalisé que plus aucun compte ne porte (l'API le vérifie). */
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
