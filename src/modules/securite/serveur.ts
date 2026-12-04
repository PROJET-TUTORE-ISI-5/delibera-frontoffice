import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { appelerApi, lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { lireCodeEnAttente } from "@/lib/session/serveur";

import {
  MOI_FICTIF,
  titulaireDe,
  type ContexteActivation,
  type ContexteCode,
  type ContexteReinitialisation,
  type IssueGoogleAffichee,
  type Moi,
  type Titulaire,
} from "./types";

/**
 * Utilisateur connecté : profil, école, permissions et jurys (GET /api/v1/moi).
 * Une seule lecture par requête, quel que soit le nombre de composants qui l'appellent.
 * À appeler sous une frontière <Suspense> (lecture de cookies, Cache Components).
 */
export const lireMoi = cache(async (): Promise<Moi> => {
  if (config.sessionFictive) return MOI_FICTIF;
  return lireApi<Moi>("/moi");
});

/** Résultat de la lecture du contexte d'un lien reçu par e-mail. */
export type ResultatLien<T> =
  { etat: "valide"; contexte: T } | { etat: "expire" } | { etat: "indisponible"; message: string };

const TITULAIRE_FICTIF: Titulaire = {
  prenom: "Session",
  nom: "Exemple",
  email: "session.fictive@exemple.cm",
  ecole: { code: "ECO", nom: "École d'exemple" },
};

async function lireContexteLien<T>(
  route: `/${string}`,
  jeton: string,
  fictif: T,
): Promise<ResultatLien<T>> {
  if (!jeton) return { etat: "expire" };
  if (config.sessionFictive) return { etat: "valide", contexte: fictif };
  try {
    const contexte = await appelerApi<T>(route, { methode: "POST", jeton: null, corps: { jeton } });
    return { etat: "valide", contexte };
  } catch (erreur) {
    // Lien inconnu, expiré ou déjà utilisé : même écran, sans en dire plus (CU12, CU18).
    if (estErreurApi(erreur) && erreur.status < 500) return { etat: "expire" };
    return {
      etat: "indisponible",
      message: estErreurApi(erreur)
        ? erreur.messageUtilisateur
        : "Une erreur inattendue est survenue.",
    };
  }
}

/** CU12 – lien d'activation (72 h) : accueil de la personne et étapes de la première connexion. */
export function lireContexteActivation(jeton: string): Promise<ResultatLien<ContexteActivation>> {
  return lireContexteLien<ContexteActivation>("/auth/activation/contexte", jeton, {
    titulaire: TITULAIRE_FICTIF,
    doubleAuthentificationExigee: true,
  });
}

/** CU18 – lien de réinitialisation (30 min) : adresse du compte concerné. */
export function lireContexteReinitialisation(
  jeton: string,
): Promise<ResultatLien<ContexteReinitialisation>> {
  return lireContexteLien<ContexteReinitialisation>("/auth/reinitialisation/contexte", jeton, {
    email: TITULAIRE_FICTIF.email,
  });
}

/**
 * CU00 – identité affichée sur l'écran du code (le mot de passe est déjà vérifié).
 * `null` si l'étape du code n'est pas en cours, `undefined` si l'identité n'a pas pu être lue :
 * l'écran reste alors utilisable, sans la carte d'identité.
 */
export async function lireContexteCode(): Promise<Titulaire | null | undefined> {
  const jetonIntermediaire = await lireCodeEnAttente();
  if (!jetonIntermediaire) return null;
  if (config.sessionFictive) return TITULAIRE_FICTIF;
  try {
    const { titulaire } = await appelerApi<ContexteCode>("/auth/code/contexte", {
      methode: "POST",
      jeton: null,
      corps: { jetonIntermediaire },
    });
    return titulaireDe(titulaire);
  } catch {
    return undefined;
  }
}

/** Cookie très court posé par le retour de Google pour signaler un refus à la page de connexion. */
export const COOKIE_ISSUE_GOOGLE = "delibera_issue_google";

/** Refus signalé par le retour de Google (lu par la page de connexion, côté serveur). */
export async function lireIssueGoogle(): Promise<IssueGoogleAffichee | undefined> {
  const valeur = (await cookies()).get(COOKIE_ISSUE_GOOGLE)?.value;
  if (!valeur) return undefined;
  try {
    const issue = JSON.parse(
      Buffer.from(valeur, "base64url").toString("utf8"),
    ) as IssueGoogleAffichee;
    return ["non-rattache", "desactive", "suspendue", "echec"].includes(issue.type)
      ? issue
      : undefined;
  } catch {
    return undefined;
  }
}
