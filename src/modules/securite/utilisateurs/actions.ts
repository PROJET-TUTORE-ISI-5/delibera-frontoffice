"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  changerStatutFictif,
  compteFictif,
  creerCompteFictif,
  modifierCompteFictif,
  reinitialiserDoubleAuthentificationFictive,
} from "./fictif";
import { schemaCompte, type ValeursCompte } from "./schemas";
import type { DonneesCompte, ResultatAction } from "./types";

/**
 * Server Functions de l'écran « Utilisateurs » (CU12). Chacune revalide les données, puis l'API
 * décide : permission UTILISATEUR_GERER, école du jeton, journal d'audit. Routes [Proposition] :
 * SPEC.md du module, section 4.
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

const INTROUVABLE: ResultatAction = { ok: false, message: "Ce compte est introuvable." };

function versDonnees(valeurs: z.output<typeof schemaCompte>): DonneesCompte {
  return {
    prenom: valeurs.prenom,
    nom: valeurs.nom,
    email: valeurs.email,
    affectations: valeurs.affectations.map((a) => ({
      roleId: Number(a.roleId),
      typePerimetre: a.typePerimetre,
      perimetreId: a.typePerimetre === "ECOLE" ? undefined : Number(a.perimetreId),
      debut: a.debut,
      fin: a.fin || undefined,
    })),
    envoyerLien: valeurs.envoyerLien,
  };
}

/** Création (id null) ou modification d'un compte et de ses rôles. */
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
  const donnees = versDonnees(lecture.data);

  try {
    if (config.sessionFictive) {
      const resultat = id === null ? creerCompteFictif(donnees) : modifierCompteFictif(id, donnees);
      if (!resultat) {
        return id === null
          ? { ok: false, message: MESSAGE_EMAIL_PRIS, erreurs: { email: MESSAGE_EMAIL_PRIS } }
          : INTROUVABLE;
      }
    } else if (id === null) {
      await appelerApi("/utilisateurs", { methode: "POST", corps: donnees });
    } else {
      // L'adresse sert d'identifiant de connexion : elle ne change pas ici.
      const { prenom, nom, affectations } = donnees;
      await appelerApi(`/utilisateurs/${id}`, {
        methode: "PUT",
        corps: { prenom, nom, affectations },
      });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revalidatePath(ROUTES.utilisateurs);
  return { ok: true };
}

type Operation =
  | "desactivation"
  | "reactivation"
  | "deverrouillage"
  | "lien-activation"
  | "double-authentification/reinitialisation";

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
  return operer(id, "double-authentification/reinitialisation");
}
