"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getTranslations } from "next-intl/server";

import { traduireMessage, type TraducteurLibre } from "@/i18n/cles";
import { messageErreurApi } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi, type ErreurApi } from "@/lib/api/probleme";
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
const identifiant = z.number().int().nonnegative();

/** Message de « securite.serveur », dans la langue de l'utilisateur (décision 0019). */
async function texte(cle: string): Promise<string> {
  return ((await getTranslations()) as unknown as TraducteurLibre)(
    `securite.serveur.${cle}` as never,
  );
}

/** Erreurs de validation, champ par champ (chemin complet), traduites. */
async function erreursTraduites(
  issues: readonly z.core.$ZodIssue[],
): Promise<Record<string, string>> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return Object.fromEntries(issues.map((i) => [i.path.join("."), traduireMessage(t, i.message)]));
}

/** Message d'une erreur de l'API : traduction de son code, sinon son détail. */
function messageApi(erreur: ErreurApi): Promise<string> {
  return messageErreurApi(erreur, erreur.messageUtilisateur);
}

async function emailPris(): Promise<ResultatAction> {
  const message = await texte("emailPris");
  return { ok: false, message, erreurs: { email: message } };
}

async function introuvable(): Promise<ResultatAction> {
  return { ok: false, message: await texte("compteIntrouvable") };
}

async function echec(erreur: unknown): Promise<ResultatAction> {
  if (estErreurApi(erreur)) {
    if (erreur.code === EMAIL_DEJA_UTILISE) return emailPris();
    return { ok: false, message: await messageApi(erreur), erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: await texte("inattendue") };
}

/** Refus d'une affectation : le message de l'API, affiché aussi sous le champ de la ligne. */
async function echecAffectation(erreur: unknown, index: number): Promise<ResultatAction> {
  const resultat = await echec(erreur);
  if (resultat.ok || !estErreurApi(erreur)) return resultat;
  const champ = champRefuse(erreur.code);
  if (!champ) return resultat;
  return {
    ...resultat,
    erreurs: { ...resultat.erreurs, [`affectations.${index}.${champ}`]: resultat.message },
  };
}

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
      message: await texte("invalide"),
      erreurs: await erreursTraduites(lecture.error.issues),
    };
  }
  if (id !== null && !identifiant.safeParse(id).success) return introuvable();
  const { prenom, nom, email, affectations } = lecture.data;

  if (id === null) {
    const donnees: DonneesCompte = {
      email,
      prenom,
      nom,
      affectations: affectations.map(versDonneesAffectation),
    };
    let invitation = false;
    try {
      if (config.sessionFictive) {
        if (!creerCompteFictif(donnees)) {
          return emailPris();
        }
      } else {
        // L'adresse d'un compte d'une autre école l'invite au lieu de créer (décision 0044).
        const cree = await appelerApi<Partial<CompteDetail> | undefined>("/utilisateurs", {
          methode: "POST",
          corps: donnees,
        });
        invitation = cree?.statut === "INVITATION_ENVOYEE";
      }
    } catch (erreur) {
      return echec(erreur);
    }
    revalidatePath(ROUTES.utilisateurs);
    return invitation ? { ok: true, invitation } : { ok: true };
  }

  // L'adresse sert d'identifiant de connexion : elle ne change pas ici.
  const identite: DonneesIdentite = { prenom, nom };
  const demandees: AffectationDemandee[] = affectations.map((a) => ({
    id: a.affectationId === "" ? null : Number(a.affectationId),
    donnees: versDonneesAffectation(a),
  }));

  if (config.sessionFictive) {
    if (!modifierCompteFictif(id, identite, demandees)) return introuvable();
    revalidatePath(ROUTES.utilisateurs);
    return { ok: true };
  }

  try {
    const actuel = await appelerApi<CompteDetail>(`/utilisateurs/${id}`);
    // L'identité d'un compte partagé avec une autre école ne se modifie pas d'ici (0044) : on ne
    // l'envoie que si elle a changé, pour que les rôles restent modifiables.
    if (actuel.prenom !== prenom || actuel.nom !== nom) {
      await appelerApi(`/utilisateurs/${id}`, { methode: "PATCH", corps: identite });
    }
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
  if (!identifiant.safeParse(id).success) return introuvable();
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
      if (!fait) return introuvable();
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

/**
 * Retire le compte de l'école, ou retire une invitation en attente (décision 0044) : ses rôles et
 * ses sessions dans l'école prennent fin, ses autres écoles ne changent pas.
 */
export async function retirerDeLEcole(id: number): Promise<ResultatAction> {
  if (!identifiant.safeParse(id).success) return introuvable();
  if (!config.sessionFictive) {
    try {
      await appelerApi(`/utilisateurs/${id}/rattachement`, { methode: "DELETE" });
    } catch (erreur) {
      return echec(erreur);
    }
  }
  revalidatePath(ROUTES.utilisateurs);
  return { ok: true };
}

/** L'application d'authentification actuelle n'est plus acceptée ; nouveau QR code à la connexion. */
export async function reinitialiserDoubleAuthentification(id: number): Promise<ResultatAction> {
  return operer(id, "reinitialisation-double-authentification");
}
