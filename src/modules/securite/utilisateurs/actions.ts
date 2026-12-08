"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  champRefuse,
  planifierAffectations,
  versDonneesAffectation,
  type AffectationDemandee,
} from "./affectations";
import {
  changerStatutFictif,
  compteFictif,
  creerCompteFictif,
  modifierCompteFictif,
  reinitialiserDoubleAuthentificationFictive,
} from "./fictif";
import { schemaCompte, type ValeursCompte } from "./schemas";
import type { CompteDetail, DonneesCompte, DonneesIdentite, ResultatAction } from "./types";

/**
 * Server Functions de l'écran « Utilisateurs » (CU12). Chacune revalide les données, puis l'API
 * décide : permission UTILISATEUR_GERER, école du jeton, journal d'audit. Routes de l'API :
 * SPEC.md du module, section 4 (UtilisateurController).
 */

/** Code de l'API quand l'adresse e-mail appartient déjà à un compte. */
const EMAIL_DEJA_UTILISE = "EMAIL_DEJA_UTILISE";
const MESSAGE_EMAIL_PRIS = "Cette adresse est déjà utilisée par un compte.";

const identifiant = z.number().int().nonnegative();

function echec(erreur: unknown): ResultatAction {
  if (estErreurApi(erreur)) {
    if (erreur.code === EMAIL_DEJA_UTILISE) {
      return { ok: false, message: MESSAGE_EMAIL_PRIS, erreurs: { email: MESSAGE_EMAIL_PRIS } };
    }
    return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
}

/** Refus d'une affectation : le message de l'API, affiché aussi sous le champ de la ligne. */
function echecAffectation(erreur: unknown, index: number): ResultatAction {
  const resultat = echec(erreur);
  if (resultat.ok || !estErreurApi(erreur)) return resultat;
  const champ = champRefuse(erreur.code);
  if (!champ) return resultat;
  return {
    ...resultat,
    erreurs: { ...resultat.erreurs, [`affectations.${index}.${champ}`]: resultat.message },
  };
}

const INTROUVABLE: ResultatAction = { ok: false, message: "Ce compte est introuvable." };

/**
 * Création (id null) ou modification d'un compte et de ses rôles.
 *
 * Création : POST /utilisateurs, avec les affectations ; l'API envoie le lien d'activation.
 * Modification : PATCH /utilisateurs/{id} (prénom, nom), puis un POST par rôle ajouté et un
 * DELETE par rôle retiré, calculés à partir de la fiche relue juste avant. L'API ne regroupe pas
 * ces appels : en cas de refus, ce qui précède reste enregistré, et l'écran est rechargé.
 */
export async function enregistrerCompte(
  id: number | null,
  valeurs: ValeursCompte,
): Promise<ResultatAction> {
  const lecture = schemaCompte.safeParse(valeurs);
  if (!lecture.success) {
    return {
      ok: false,
      message: "Certaines informations sont invalides.",
      erreurs: Object.fromEntries(lecture.error.issues.map((i) => [i.path.join("."), i.message])),
    };
  }
  if (id !== null && !identifiant.safeParse(id).success) return INTROUVABLE;
  const { prenom, nom, email, affectations } = lecture.data;

  if (id === null) {
    const donnees: DonneesCompte = {
      email,
      prenom,
      nom,
      affectations: affectations.map(versDonneesAffectation),
    };
    try {
      if (config.sessionFictive) {
        if (!creerCompteFictif(donnees)) {
          return { ok: false, message: MESSAGE_EMAIL_PRIS, erreurs: { email: MESSAGE_EMAIL_PRIS } };
        }
      } else {
        await appelerApi("/utilisateurs", { methode: "POST", corps: donnees });
      }
    } catch (erreur) {
      return echec(erreur);
    }
    revalidatePath(ROUTES.utilisateurs);
    return { ok: true };
  }

  // L'adresse sert d'identifiant de connexion : elle ne change pas ici.
  const identite: DonneesIdentite = { prenom, nom };
  const demandees: AffectationDemandee[] = affectations.map((a) => ({
    id: a.affectationId === "" ? null : Number(a.affectationId),
    donnees: versDonneesAffectation(a),
  }));

  if (config.sessionFictive) {
    if (!modifierCompteFictif(id, identite, demandees)) return INTROUVABLE;
    revalidatePath(ROUTES.utilisateurs);
    return { ok: true };
  }

  try {
    const actuel = await appelerApi<CompteDetail>(`/utilisateurs/${id}`);
    await appelerApi(`/utilisateurs/${id}`, { methode: "PATCH", corps: identite });
    const plan = planifierAffectations(actuel.affectations, demandees);
    // Les ajouts d'abord : un rôle refusé n'a pas fait perdre ceux que la ligne remplaçait.
    for (const { index, donnees } of plan.aAjouter) {
      try {
        await appelerApi(`/utilisateurs/${id}/affectations`, { methode: "POST", corps: donnees });
      } catch (erreur) {
        return echecAffectation(erreur, index);
      }
    }
    for (const affectationId of plan.aRetirer) {
      await appelerApi(`/utilisateurs/${id}/affectations/${affectationId}`, {
        methode: "DELETE",
      });
    }
  } catch (erreur) {
    return echec(erreur);
  } finally {
    revalidatePath(ROUTES.utilisateurs);
  }
  return { ok: true };
}

type Operation =
  | "desactivation"
  | "reactivation"
  | "deverrouillage"
  | "lien-activation"
  | "reinitialisation-double-authentification";

async function operer(id: number, operation: Operation): Promise<ResultatAction> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  try {
    if (config.sessionFictive) {
      const fait =
        operation === "desactivation"
          ? changerStatutFictif(id, "DESACTIVE")
          : operation === "reactivation" || operation === "deverrouillage"
            ? changerStatutFictif(id, "ACTIF")
            : operation === "lien-activation"
              ? compteFictif(id)
              : reinitialiserDoubleAuthentificationFictive(id);
      if (!fait) return INTROUVABLE;
    } else {
      await appelerApi(`/utilisateurs/${id}/${operation}`, { methode: "POST" });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.utilisateurs);
  return { ok: true };
}

/** Désactive le compte : connexion impossible, sessions fermées, rôles conservés. */
export async function desactiverCompte(id: number): Promise<ResultatAction> {
  return operer(id, "desactivation");
}

export async function reactiverCompte(id: number): Promise<ResultatAction> {
  return operer(id, "reactivation");
}

/** Lève le verrouillage (5 échecs) avant la fin des 15 minutes. */
export async function deverrouillerCompte(id: number): Promise<ResultatAction> {
  return operer(id, "deverrouillage");
}

/** Nouveau lien d'activation (72 h) ; l'ancien cesse de fonctionner. */
export async function renvoyerLienActivation(id: number): Promise<ResultatAction> {
  return operer(id, "lien-activation");
}

/** L'application d'authentification actuelle n'est plus acceptée ; nouveau QR code à la connexion. */
export async function reinitialiserDoubleAuthentification(id: number): Promise<ResultatAction> {
  return operer(id, "reinitialisation-double-authentification");
}
