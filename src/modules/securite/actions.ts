"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES, suiteSure } from "@/lib/routes";
import { estJetonsSession, type JetonsSession } from "@/lib/session/cookies";
import {
  fermerSession,
  jetonAcces,
  lireCodeEnAttente,
  memoriserCodeEnAttente,
  ouvrirSession,
  oublierCodeEnAttente,
} from "@/lib/session/serveur";

import {
  schemaCode,
  schemaConnexion,
  schemaDemandeReinitialisation,
  schemaNouveauMotDePasse,
} from "./schemas";
import { ecranDeRefus, poursuivreConnexion } from "./connexion";
import { MESSAGE_IDENTIFIANTS, messageCodeIncorrect } from "./messages";
import { COOKIE_ISSUE_GOOGLE } from "./serveur";
import {
  CODES_SECURITE,
  type EcranRefus,
  type ResultatActivation,
  type ResultatConnexion,
} from "./types";

/**
 * Server Functions du module M1 (CU00, CU12, CU18). Elles seules appellent les routes
 * /api/v1/auth/** : les jetons ne transitent jamais par le navigateur.
 * Règles de confidentialité (planche Figma « Connexion – règles de confidentialité ») : rien ne
 * révèle un compte ni son état avant la vérification du mot de passe.
 */

export type EtatFormulaire = {
  message?: string;
  erreurs?: Record<string, string>;
  succes?: boolean;
  /**
   * Valeurs à réafficher : React réinitialise le formulaire après chaque envoi, on les redonne
   * en defaultValue (jamais un mot de passe).
   */
  valeurs?: Record<string, string>;
  /** Échec neutre de la connexion : même message quel que soit le motif (CU00). */
  neutre?: boolean;
  /** Écran dédié, affiché seulement une fois le mot de passe vérifié. */
  ecran?: EcranRefus;
  /** Lien d'activation ou de réinitialisation expiré ou déjà utilisé. */
  lienExpire?: boolean;
  /** Activation : de quoi enrôler l'application d'authentification (étape « Vérification »). */
  enrolement?: { cleSecrete: string; qrCode: string };
};

function erreursDeValidation(erreur: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    erreur.issues.map((i) => [String(i.path[0] ?? "formulaire"), i.message]),
  );
}

function messageDe(erreur: unknown, parDefaut: string): string {
  if (!estErreurApi(erreur)) return parDefaut;
  if (erreur.status === 502) return erreur.messageUtilisateur;
  return erreur.probleme.detail ?? parDefaut;
}

/** CU00 – connexion par e-mail et mot de passe. */
export async function connecter(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  // Un refus signalé par Google ne doit plus s'afficher après une nouvelle tentative.
  (await cookies()).delete({ name: COOKIE_ISSUE_GOOGLE, path: config.basePath || "/" });
  const saisie = schemaConnexion.safeParse({
    email: donnees.get("email"),
    motDePasse: donnees.get("motDePasse"),
  });
  const valeurs = { email: String(donnees.get("email") ?? "") };
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error), valeurs };

  let resultat: ResultatConnexion;
  try {
    resultat = await appelerApi<ResultatConnexion>("/auth/connexion", {
      methode: "POST",
      jeton: null,
      corps: saisie.data,
    });
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      const ecran = ecranDeRefus(erreur);
      // Désactivé ou suspendu : l'API ne le dit qu'avec le bon mot de passe.
      if (ecran && ecran.type !== "verrouille") return { ecran, valeurs };
      // Message neutre : ne jamais révéler si le compte existe ni dans quel état il est.
      if ([400, 401, 403, 404, 422, 423].includes(erreur.status)) {
        return { message: MESSAGE_IDENTIFIANTS, neutre: true, valeurs };
      }
    }
    return {
      message: messageDe(erreur, "La connexion a échoué. Réessayez dans un instant."),
      valeurs,
    };
  }

  const vers = await poursuivreConnexion(resultat, suiteSure(String(donnees.get("suite") ?? "")));
  if (!vers)
    return { message: "Réponse inattendue du serveur. Réessayez dans un instant.", valeurs };
  redirect(vers);
}

/** CU00 – double authentification : code TOTP à 6 chiffres. */
export async function verifierCode(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaCode.safeParse({ code: donnees.get("code") });
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error) };

  const jetonIntermediaire = await lireCodeEnAttente();
  if (!jetonIntermediaire) redirect(ROUTES.connexion);

  let jetons: JetonsSession;
  try {
    jetons = await appelerApi<JetonsSession>("/auth/code", {
      methode: "POST",
      jeton: null,
      corps: { jetonIntermediaire, code: saisie.data.code },
    });
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      const ecran = ecranDeRefus(erreur);
      if (ecran) {
        await oublierCodeEnAttente();
        return { ecran };
      }
      if (erreur.code === CODES_SECURITE.CODE_INCORRECT) {
        return { erreurs: { code: messageCodeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (erreur.status === 401) {
        await oublierCodeEnAttente();
        return {
          message: "L'étape de vérification a expiré. Reconnectez-vous pour recevoir un code.",
        };
      }
    }
    return { message: messageDe(erreur, "Code incorrect ou expiré.") };
  }
  if (!estJetonsSession(jetons)) return { message: "Réponse inattendue du serveur." };
  await ouvrirSession(jetons);
  redirect(suiteSure(String(donnees.get("suite") ?? "")));
}

/** CU00 – « Changer » sur l'écran du code : abandon de l'étape, retour à la connexion. */
export async function changerDeCompte(): Promise<void> {
  await oublierCodeEnAttente();
  redirect(ROUTES.connexion);
}

/** CU00 – déconnexion : révocation côté API, puis suppression des cookies. */
export async function deconnecter(): Promise<void> {
  const jeton = await jetonAcces();
  if (jeton) {
    try {
      await appelerApi("/auth/deconnexion", { methode: "POST", jeton });
    } catch {
      // La session expirera d'elle-même : la déconnexion locale suffit.
    }
  }
  await fermerSession();
  redirect(ROUTES.connexion);
}

/**
 * CU18 – demande de lien de réinitialisation : même réponse que le compte existe ou non.
 * Un compte pas encore activé reçoit un nouveau lien d'activation (72 h) : c'est l'API qui choisit.
 */
export async function demanderReinitialisation(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaDemandeReinitialisation.safeParse({ email: donnees.get("email") });
  const valeurs = { email: String(donnees.get("email") ?? "") };
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error), valeurs };
  try {
    await appelerApi("/auth/mot-de-passe-oublie", {
      methode: "POST",
      jeton: null,
      corps: saisie.data,
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status >= 500)
      return { message: erreur.messageUtilisateur, valeurs };
  }
  return { succes: true, valeurs: { email: saisie.data.email } };
}

function lireNouveauMotDePasse(donnees: FormData) {
  return schemaNouveauMotDePasse.safeParse({
    motDePasse: donnees.get("motDePasse"),
    confirmation: donnees.get("confirmation"),
  });
}

/** CU18 – nouveau mot de passe avec le lien reçu (usage unique, 30 min). */
export async function reinitialiser(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error) };
  const jeton = String(donnees.get("jeton") ?? "");
  if (!jeton) return { lienExpire: true };
  try {
    await appelerApi("/auth/reinitialisation", {
      methode: "POST",
      jeton: null,
      corps: { jeton, nouveauMotDePasse: saisie.data.motDePasse },
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.LIEN_EXPIRE) {
      return { lienExpire: true };
    }
    if (estErreurApi(erreur) && erreur.status === 400) {
      return { erreurs: { motDePasse: messageDe(erreur, "Mot de passe refusé.") } };
    }
    return {
      message: messageDe(erreur, "Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau."),
    };
  }
  return { succes: true };
}

/**
 * CU12 – première connexion, étape « Mot de passe » : activation du compte avec le lien reçu
 * (72 h). Sans double authentification, la session s'ouvre et l'étape « Vos accès » suit ;
 * sinon l'étape « Vérification » enrôle l'application d'authentification.
 */
export async function activer(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error) };
  const jeton = String(donnees.get("jeton") ?? "");
  if (!jeton) return { lienExpire: true };

  let resultat: ResultatActivation;
  try {
    resultat = await appelerApi<ResultatActivation>("/auth/activation", {
      methode: "POST",
      jeton: null,
      corps: { jeton, motDePasse: saisie.data.motDePasse },
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.LIEN_EXPIRE) {
      return { lienExpire: true };
    }
    if (estErreurApi(erreur) && erreur.status === 400) {
      return { erreurs: { motDePasse: messageDe(erreur, "Mot de passe refusé.") } };
    }
    return { message: messageDe(erreur, "Le compte n'a pas pu être activé. Réessayez.") };
  }

  const enrolement = resultat.enrolement;
  if (
    enrolement &&
    enrolement.jetonIntermediaire &&
    enrolement.cleSecrete &&
    enrolement.qrCode.startsWith("data:image/")
  ) {
    await memoriserCodeEnAttente(enrolement.jetonIntermediaire);
    return { enrolement: { cleSecrete: enrolement.cleSecrete, qrCode: enrolement.qrCode } };
  }
  if (estJetonsSession(resultat.jetons)) {
    await ouvrirSession(resultat.jetons);
    redirect(`${ROUTES.vosAcces}?etapes=2`);
  }
  return { message: "Réponse inattendue du serveur. Réessayez dans un instant." };
}

/** CU12 – première connexion, étape « Vérification » : premier code de l'application. */
export async function activerDoubleAuthentification(
  etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaCode.safeParse({ code: donnees.get("code") });
  if (!saisie.success) return { ...etat, erreurs: erreursDeValidation(saisie.error) };

  const jetonIntermediaire = await lireCodeEnAttente();
  if (!jetonIntermediaire) return { lienExpire: true };

  let jetons: JetonsSession;
  try {
    jetons = await appelerApi<JetonsSession>("/auth/totp/activation", {
      methode: "POST",
      jeton: null,
      corps: { jetonIntermediaire, code: saisie.data.code },
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.CODE_INCORRECT) {
      return {
        ...etat,
        erreurs: { code: "Code incorrect. Saisissez le code affiché maintenant." },
      };
    }
    return { ...etat, message: messageDe(erreur, "La vérification a échoué. Réessayez.") };
  }
  if (!estJetonsSession(jetons)) return { ...etat, message: "Réponse inattendue du serveur." };
  await ouvrirSession(jetons);
  redirect(`${ROUTES.vosAcces}?etapes=3`);
}

/** CU00 – changement du mot de passe imposé à la première connexion. */
export async function changerMotDePasse(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: erreursDeValidation(saisie.error) };
  try {
    await appelerApi("/moi/mot-de-passe", {
      methode: "PUT",
      corps: {
        ancienMotDePasse: String(donnees.get("ancienMotDePasse") ?? ""),
        nouveauMotDePasse: saisie.data.motDePasse,
      },
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.estSessionExpiree) redirect(ROUTES.connexion);
    return { message: messageDe(erreur, "Le mot de passe n'a pas pu être changé.") };
  }
  redirect(ROUTES.accueil);
}
