"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import type { TraducteurLibre } from "@/i18n/cles";
import { erreursDeValidation, messageErreurApi } from "@/i18n/serveur";
import { appelerApi, appelerApiAvecEnTetes } from "@/lib/api/serveur";
import { estErreurApi, type ErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES, suiteSure } from "@/lib/routes";
import { COOKIE_API_RENOUVELLEMENT } from "@/lib/session/cookies";
import { origineClient } from "@/lib/session/origine";
import {
  fermerSession,
  jetonAcces,
  jetonRenouvellement,
  oublierEtape,
} from "@/lib/session/serveur";

import {
  schemaCode,
  schemaConnexion,
  schemaDemandeReinitialisation,
  schemaNouveauMotDePasse,
} from "./schemas";
import { ecranDeRefus, enTetesNavigateur, poursuivreConnexion } from "./connexion";
import { messageCodeIncorrect, messageMotDePasseNonConforme } from "./messages";
import { COOKIE_ISSUE_GOOGLE, lireEtapeEnCours } from "./serveur";
import {
  CODES_SECURITE,
  ETAPES_CODE,
  type ActivationRequete,
  type CodeRequete,
  type ConnexionReponse,
  type ConnexionRequete,
  type EcranRefus,
  type JetonEtapeRequete,
  type MotDePasseInitialRequete,
  type MotDePasseOublieRequete,
  type Parcours,
  type ReinitialisationRequete,
} from "./types";

/**
 * Server Functions du module M1 (CU00, CU12, CU18). Elles seules appellent les routes
 * /api/v1/auth/** : les jetons ne transitent jamais par le navigateur.
 * Contrat : Swagger de l'API, étiquette « Authentification » (types.ts).
 * Règles de confidentialité (planche Figma « Connexion – règles de confidentialité ») : rien ne
 * révèle un compte ni son état avant la vérification du mot de passe.
 * Les messages renvoyés sont dans la langue de l'utilisateur (« securite.serveur », décision 0019).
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
  /** Jeton d'étape expiré (5 min) ou déjà utilisé : il faut se reconnecter. */
  etapeExpiree?: boolean;
};

/** Messages des Server Functions de l'authentification, dans la langue de l'utilisateur. */
const textes = () => getTranslations("securite.serveur");

/** Étape expirée (5 min) ou déjà utilisée : il faut se reconnecter. */
async function etapeExpiree(): Promise<EtatFormulaire> {
  return { message: (await textes())("etapeExpiree"), etapeExpiree: true };
}

async function reponseInattendue(): Promise<EtatFormulaire> {
  return { message: (await textes())("reponseInattendue") };
}

/** Mot de passe refusé par la politique de l'API : erreur sous le champ (jamais un toast). */
async function erreurMotDePasse(erreur: unknown): Promise<EtatFormulaire | undefined> {
  if (!estErreurApi(erreur)) return undefined;
  if (erreur.code === CODES_SECURITE.MOT_DE_PASSE_NON_CONFORME) {
    const t = (await getTranslations()) as unknown as TraducteurLibre;
    return {
      erreurs: { motDePasse: messageMotDePasseNonConforme(t, erreur.probleme.reglesNonRespectees) },
    };
  }
  if (erreur.status === 400) {
    const t = await textes();
    return { erreurs: { motDePasse: await messageErreurApi(erreur, t("motDePasseRefuse")) } };
  }
  return undefined;
}

/** Code faux, avec le nombre d'essais restants quand l'API le donne. */
async function codeIncorrect(tentativesRestantes: unknown): Promise<string> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return messageCodeIncorrect(t, tentativesRestantes);
}

function estEtapeExpiree(erreur: unknown): erreur is ErreurApi {
  return estErreurApi(erreur) && erreur.code === CODES_SECURITE.JETON_ETAPE_INVALIDE;
}

function lireSuite(donnees: FormData): string {
  return suiteSure(String(donnees.get("suite") ?? ""));
}

/**
 * Appel d'une route /auth/** qui répond une ConnexionReponse (corps et en-têtes). Elle peut ouvrir
 * la session : le navigateur et son adresse l'accompagnent (« Sessions ouvertes »).
 */
async function appelerEtape(chemin: `/auth/${string}`, corps: unknown) {
  return appelerApiAvecEnTetes<ConnexionReponse>(chemin, {
    methode: "POST",
    jeton: null,
    corps,
    enTetes: enTetesNavigateur(await headers()),
  });
}

/** Ouvre la session ou passe à l'étape suivante ; ne revient que si la réponse est inattendue. */
async function continuer(
  reponse: { donnees: ConnexionReponse; enTetes: Headers },
  suite: string,
  parcours: Parcours,
): Promise<EtatFormulaire> {
  const vers = await poursuivreConnexion(reponse.donnees, reponse.enTetes, suite, parcours);
  if (!vers) return reponseInattendue();
  redirect(vers);
}

/** CU00 – connexion par e-mail et mot de passe (POST /auth/connexion). */
export async function connecter(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  // Un refus signalé par Google ne doit plus s'afficher après une nouvelle tentative.
  (await cookies()).delete({ name: COOKIE_ISSUE_GOOGLE, path: config.basePath || "/" });
  const saisie = schemaConnexion.safeParse({
    email: donnees.get("email"),
    motDePasse: donnees.get("motDePasse"),
  });
  const valeurs = { email: String(donnees.get("email") ?? "") };
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error), valeurs };

  let reponse;
  try {
    reponse = await appelerEtape("/auth/connexion", saisie.data satisfies ConnexionRequete);
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      const ecran = ecranDeRefus(erreur);
      // Désactivé ou suspendu : l'API ne le dit qu'avec le bon mot de passe.
      if (ecran && ecran.type !== "verrouille") return { ecran, valeurs };
      // Message neutre (IDENTIFIANTS_INVALIDES et tout autre refus) : ne jamais révéler si le
      // compte existe ni dans quel état il est.
      if (erreur.status >= 400 && erreur.status < 500) {
        return { message: (await textes())("identifiants"), neutre: true, valeurs };
      }
    }
    return {
      message: await messageErreurApi(erreur, (await textes())("connexionEchouee")),
      valeurs,
    };
  }
  return { ...(await continuer(reponse, lireSuite(donnees), "connexion")), valeurs };
}

/**
 * CU00 – étapes CODE_TOTP et CODE_EMAIL : code à 6 chiffres de l'application ou reçu par e-mail
 * (POST /auth/code ; le jeton d'étape dit lequel est attendu).
 */
export async function verifierCode(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaCode.safeParse({ code: donnees.get("code") });
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error) };

  const etape = await lireEtapeEnCours(ETAPES_CODE);
  if (!etape) return etapeExpiree();

  let reponse;
  try {
    reponse = await appelerEtape("/auth/code", {
      jetonEtape: etape.jetonEtape,
      code: saisie.data.code,
    } satisfies CodeRequete);
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      const ecran = ecranDeRefus(erreur, etape.titulaire);
      if (ecran) {
        await oublierEtape();
        return { ecran };
      }
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: await codeIncorrect(erreur.probleme.tentativesRestantes) } };
      }
      if (estEtapeExpiree(erreur)) {
        await oublierEtape();
        return etapeExpiree();
      }
    }
    return { message: await messageErreurApi(erreur, (await textes())("codeIncorrect")) };
  }
  return continuer(reponse, lireSuite(donnees), etape.parcours);
}

/**
 * CU00 – étape CODE_EMAIL : nouveau code par e-mail (POST /auth/code/renvoi, décision 0038).
 * Le nouveau jeton d'étape remplace l'ancien dans le cookie ; on reste sur la page.
 */
export async function renvoyerCode(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const etape = await lireEtapeEnCours("CODE_EMAIL");
  if (!etape) return etapeExpiree();
  try {
    const reponse = await appelerEtape("/auth/code/renvoi", {
      jetonEtape: etape.jetonEtape,
    } satisfies JetonEtapeRequete);
    const vers = await poursuivreConnexion(
      reponse.donnees,
      reponse.enTetes,
      lireSuite(donnees),
      etape.parcours,
    );
    if (!vers) return reponseInattendue();
    return { succes: true, message: (await textes())("nouveauCodeEnvoye") };
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.RENVOI_TROP_TOT) {
        return { message: (await textes())("renvoiTropTot") };
      }
      const ecran = ecranDeRefus(erreur, etape.titulaire);
      if (ecran) {
        await oublierEtape();
        return { ecran };
      }
      if (estEtapeExpiree(erreur)) {
        await oublierEtape();
        return etapeExpiree();
      }
    }
    return { message: await messageErreurApi(erreur, (await textes())("renvoiEchoue")) };
  }
}

/** CU00 – étape CHANGEMENT_MOT_DE_PASSE : mot de passe provisoire à remplacer. */
export async function changerMotDePasse(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error) };

  const etape = await lireEtapeEnCours("CHANGEMENT_MOT_DE_PASSE");
  if (!etape) return etapeExpiree();

  let reponse;
  try {
    reponse = await appelerEtape("/auth/mot-de-passe-initial", {
      jetonEtape: etape.jetonEtape,
      nouveauMotDePasse: saisie.data.motDePasse,
    } satisfies MotDePasseInitialRequete);
  } catch (erreur) {
    const refus = await erreurMotDePasse(erreur);
    if (refus) return refus;
    if (estEtapeExpiree(erreur)) {
      await oublierEtape();
      return etapeExpiree();
    }
    return { message: await messageErreurApi(erreur, (await textes())("motDePasseNonChange")) };
  }
  return continuer(reponse, lireSuite(donnees), etape.parcours);
}

/**
 * CU00, CU12 – étape ENROLEMENT_TOTP : premier code de la nouvelle application
 * (POST /auth/enrolement/confirmation). Le QR code a été demandé par la page de l'étape.
 */
export async function confirmerEnrolement(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaCode.safeParse({ code: donnees.get("code") });
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error) };

  const etape = await lireEtapeEnCours("ENROLEMENT_TOTP");
  if (!etape) return etapeExpiree();

  let reponse;
  try {
    reponse = await appelerEtape("/auth/enrolement/confirmation", {
      jetonEtape: etape.jetonEtape,
      code: saisie.data.code,
    } satisfies CodeRequete);
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.CODE_INVALIDE) {
        return { erreurs: { code: (await textes())("codeIncorrectEnrolement") } };
      }
      if (erreur.code === CODES_SECURITE.ENROLEMENT_NON_DEMARRE) {
        return { message: (await textes())("qrCodeExpire") };
      }
      if (estEtapeExpiree(erreur)) {
        await oublierEtape();
        return etapeExpiree();
      }
    }
    return { message: await messageErreurApi(erreur, (await textes())("verificationEchouee")) };
  }
  return continuer(reponse, lireSuite(donnees), etape.parcours);
}

/** CU00 – « Changer » sur l'écran d'une étape : abandon, retour à la connexion. */
export async function changerDeCompte(): Promise<void> {
  await oublierEtape();
  redirect(ROUTES.connexion);
}

/**
 * CU00 – déconnexion (POST /auth/deconnexion) : avec le cookie de renouvellement et l'origine du
 * client web, sinon avec le jeton d'accès ; puis suppression des cookies.
 */
export async function deconnecter(): Promise<void> {
  const [renouvellement, acces] = await Promise.all([jetonRenouvellement(), jetonAcces()]);
  if (renouvellement || acces) {
    const origine = origineClient(
      await headers(),
      undefined,
      config.cookiesSecurises ? "https" : "http",
    );
    try {
      await appelerApi("/auth/deconnexion", {
        methode: "POST",
        jeton: renouvellement ? null : acces,
        enTetes:
          renouvellement && origine
            ? { cookie: `${COOKIE_API_RENOUVELLEMENT}=${renouvellement}`, origin: origine }
            : undefined,
      });
    } catch {
      // Session déjà close ou API injoignable : elle expirera d'elle-même (30 min d'inactivité),
      // la déconnexion locale suffit.
    }
  }
  await fermerSession();
  redirect(ROUTES.connexion);
}

/**
 * CU18 – demande de lien de réinitialisation (POST /auth/mot-de-passe-oublie, 202) : même réponse
 * que le compte existe ou non. Un compte pas encore activé reçoit un nouveau lien d'activation.
 */
export async function demanderReinitialisation(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = schemaDemandeReinitialisation.safeParse({ email: donnees.get("email") });
  const valeurs = { email: String(donnees.get("email") ?? "") };
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error), valeurs };
  try {
    await appelerApi("/auth/mot-de-passe-oublie", {
      methode: "POST",
      jeton: null,
      corps: saisie.data satisfies MotDePasseOublieRequete,
    });
  } catch (erreur) {
    // Seule une panne se signale : un refus révélerait l'existence du compte.
    if (estErreurApi(erreur) && erreur.status >= 500)
      return { message: await messageErreurApi(erreur, erreur.messageUtilisateur), valeurs };
  }
  return { succes: true, valeurs: { email: saisie.data.email } };
}

function lireNouveauMotDePasse(donnees: FormData) {
  return schemaNouveauMotDePasse.safeParse({
    motDePasse: donnees.get("motDePasse"),
    confirmation: donnees.get("confirmation"),
  });
}

/** CU18 – nouveau mot de passe avec le lien reçu (POST /auth/reinitialisation, 204). */
export async function reinitialiser(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error) };
  const jeton = String(donnees.get("jeton") ?? "");
  if (!jeton) return { lienExpire: true };
  try {
    await appelerApi("/auth/reinitialisation", {
      methode: "POST",
      jeton: null,
      corps: { jeton, nouveauMotDePasse: saisie.data.motDePasse } satisfies ReinitialisationRequete,
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.LIEN_INVALIDE) {
      return { lienExpire: true };
    }
    // Un mot de passe refusé laisse le lien valable : on peut réessayer.
    const refus = await erreurMotDePasse(erreur);
    if (refus) return refus;
    return {
      message: await messageErreurApi(erreur, (await textes())("lienExpire")),
    };
  }
  return { succes: true };
}

/**
 * CU12 – première connexion, étape « Mot de passe » : activation du compte avec le lien reçu
 * (POST /auth/activation, lien de 72 h). Sans double authentification, la session s'ouvre et
 * « Vos accès » suit ; sinon l'étape ENROLEMENT_TOTP enregistre l'application d'authentification.
 */
export async function activer(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const saisie = lireNouveauMotDePasse(donnees);
  if (!saisie.success) return { erreurs: await erreursDeValidation(saisie.error) };
  const jeton = String(donnees.get("jeton") ?? "");
  if (!jeton) return { lienExpire: true };

  let reponse;
  try {
    reponse = await appelerEtape("/auth/activation", {
      jeton,
      motDePasse: saisie.data.motDePasse,
    } satisfies ActivationRequete);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === CODES_SECURITE.LIEN_INVALIDE) {
      return { lienExpire: true };
    }
    const refus = await erreurMotDePasse(erreur);
    if (refus) return refus;
    return { message: await messageErreurApi(erreur, (await textes())("activationEchouee")) };
  }
  // « Vos accès » rappelle le parcours : 2 étapes, ou 3 avec la double authentification.
  const etapes = reponse.donnees?.statut === "SESSION_OUVERTE" ? 2 : 3;
  return continuer(reponse, `${ROUTES.vosAcces}?etapes=${etapes}`, "activation");
}
