"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getTranslations } from "next-intl/server";

import { traduireMessage, type TraducteurLibre } from "@/i18n/cles";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi, type ErreurApi } from "@/lib/api/probleme";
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
const identifiant = z.number().int().nonnegative();

/** Message de « securite.serveur », dans la langue de l'utilisateur (décision 0019). */
async function texte(cle: string): Promise<string> {
  return ((await getTranslations()) as unknown as TraducteurLibre)(
    `securite.serveur.${cle}` as never,
  );
}

/** Erreurs de validation, champ par champ (chemin complet), traduites. */
async function erreursTraduites(issues: readonly z.core.$ZodIssue[]): Promise<Record<string, string>> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return Object.fromEntries(issues.map((i) => [i.path.join("."), traduireMessage(t, i.message)]));
}

/** Message d'une erreur de l'API : traduction de son code, sinon son détail. */
async function messageApi(erreur: ErreurApi): Promise<string> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  const cle = `erreursApi.codes.${erreur.code}`;
  return erreur.code && t.has(cle as never) ? t(cle as never) : erreur.messageUtilisateur;
}

/** Refus de la session fictive, comme l'API les signalerait. */
async function refusFictif(refus: EchecFictif): Promise<ResultatRole> {
  const cles: Record<EchecFictif, string> = {
    INTROUVABLE: "roleIntrouvable",
    PREDEFINI: "rolePredefini",
    CODE_PRIS: "codeRolePris",
    ATTRIBUE: "roleAttribue",
  };
  const message = await texte(cles[refus]);
  return refus === "CODE_PRIS"
    ? { ok: false, message, erreurs: { code: message } }
    : { ok: false, message };
}

async function invalide(issues: readonly z.core.$ZodIssue[]): Promise<ResultatRole> {
  return { ok: false, message: await texte("invalide"), erreurs: await erreursTraduites(issues) };
}

async function echec(erreur: unknown): Promise<ResultatRole> {
  if (estErreurApi(erreur)) {
    const message = await messageApi(erreur);
    if (erreur.code === CODE_DEJA_UTILISE) return { ok: false, message, erreurs: { code: message } };
    return { ok: false, message, erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: await texte("inattendue") };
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
      if (role === "CODE_PRIS") return refusFictif("CODE_PRIS");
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
  if (!identifiant.safeParse(id).success) return refusFictif("INTROUVABLE");
  const lecture = schemaRole.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;

  try {
    if (config.sessionFictive) {
      const refus = modifierRoleFictif(id, donnees);
      if (refus) return refusFictif(refus);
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
  if (!identifiant.safeParse(id).success) return refusFictif("INTROUVABLE");
  const lecture = schemaCopie.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;

  let copie: number;
  try {
    if (config.sessionFictive) {
      const role = dupliquerRoleFictif(id, donnees);
      if (typeof role === "string") return refusFictif(role);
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
  if (!identifiant.safeParse(id).success) return refusFictif("INTROUVABLE");
  try {
    if (config.sessionFictive) {
      const refus = supprimerRoleFictif(id);
      if (refus) return refusFictif(refus);
    } else {
      await appelerApi(`/roles/${id}`, { methode: "DELETE" });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.roles);
  return { ok: true };
}
