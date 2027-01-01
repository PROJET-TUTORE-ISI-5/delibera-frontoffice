import "server-only";

import type { ErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { adresseConsole, adresseGenerale } from "@/lib/session/ecole-hote";
import { origineClient } from "@/lib/session/origine";
import { jetonsDepuisReponse } from "@/lib/session/cookies";
import { memoriserEtape, ouvrirSession } from "@/lib/session/serveur";

import { dateUtc, encoderEtape, etapeDepuisReponse, pageEtape } from "./etape";
import {
  CODES_SECURITE,
  type ConnexionReponse,
  type EcranRefus,
  type Parcours,
  type Titulaire,
} from "./types";

/**
 * Étapes communes aux Server Functions de l'authentification (actions.ts) et au retour de Google.
 * Hors du fichier "use server" : ces fonctions ne doivent pas pouvoir être appelées du navigateur.
 */

/**
 * Navigateur et adresse de la personne, à joindre aux appels /auth/** qui peuvent ouvrir une
 * session : l'API les enregistre avec la session (« Sessions ouvertes » de « Mon compte »). Sans
 * eux, elle ne verrait que le serveur Next.js. L'adresse suit la même règle que le relais
 * (X-Real-IP posé par Nginx, sinon X-Forwarded-For).
 */
export function enTetesNavigateur(requete: Headers): Record<string, string> {
  const enTetes: Record<string, string> = {};
  const agent = requete.get("user-agent");
  if (agent) enTetes["user-agent"] = agent;
  const ip = requete.get("x-real-ip") ?? requete.get("x-forwarded-for");
  if (ip) enTetes["x-forwarded-for"] = ip;
  // Décision 0054 : l'API lit l'origine pour réserver la console aux comptes de la plateforme.
  // Seulement avec un domaine : sans lui, l'origine (IP, localhost) n'est pas forcément admise.
  if (config.domaine) {
    const origine = origineClient(requete, undefined, config.cookiesSecurises ? "https" : "http");
    if (origine) enTetes.origin = origine;
  }
  return enTetes;
}

/**
 * Écran dédié d'après le code d'erreur de l'API : compte désactivé, école suspendue, compte
 * verrouillé. L'API ne renvoie ces codes qu'une fois l'identité vérifiée ; elle ne joint pas
 * l'identité à l'erreur, d'où `titulaire`, connu quand l'étape du code est en cours.
 */
export function ecranDeRefus(erreur: ErreurApi, titulaire?: Titulaire): EcranRefus | undefined {
  if (erreur.code === CODES_SECURITE.COMPTE_DESACTIVE) return { type: "desactive", titulaire };
  if (erreur.code === CODES_SECURITE.ECOLE_SUSPENDUE) return { type: "suspendue", titulaire };
  if (
    erreur.code === CODES_SECURITE.CONSOLE_REQUISE ||
    erreur.code === CODES_SECURITE.CONSOLE_RESERVEE
  ) {
    const requise = erreur.code === CODES_SECURITE.CONSOLE_REQUISE;
    const protocole = config.cookiesSecurises ? "https" : "http";
    const adresse = config.domaine
      ? (requise ? adresseConsole : adresseGenerale)(protocole, config.domaine, config.basePath)
      : undefined;
    return { type: requise ? "console-requise" : "console-reservee", titulaire, adresse };
  }
  if (erreur.code === CODES_SECURITE.COMPTE_VERROUILLE) {
    return {
      type: "verrouille",
      titulaire,
      deverrouillageA: dateUtc(erreur.probleme.verrouilleJusqua),
    };
  }
  return undefined;
}

/**
 * Suite du parcours après une réponse de l'API (ConnexionReponse) :
 *  - SESSION_OUVERTE : jeton d'accès (corps) et jeton de renouvellement (Set-Cookie) deviennent les
 *    cookies httpOnly du client web ; on va à `suite` ;
 *  - ETAPE_REQUISE : l'étape est gardée dans le cookie delibera_etape ; on va à la page de l'étape.
 * Renvoie le chemin où aller (sans basePath), ou `undefined` si la réponse est inattendue.
 */
export async function poursuivreConnexion(
  reponse: ConnexionReponse | undefined,
  enTetes: Headers,
  suite: string,
  parcours: Parcours = "connexion",
): Promise<string | undefined> {
  if (!reponse) return undefined;
  if (reponse.statut === "SESSION_OUVERTE") {
    const jetons = jetonsDepuisReponse(reponse.session, enTetes.getSetCookie());
    if (!jetons) return undefined;
    // Compte sans accès à l'école de l'adresse (décision 0053) : vers l'accueil général
    return (await ouvrirSession(jetons)) ?? suite;
  }
  const etape = etapeDepuisReponse(reponse, parcours);
  if (!etape) return undefined;
  await memoriserEtape(encoderEtape(etape), reponse.jetonEtapeExpireDans);
  return pageEtape(etape.etape, suite);
}
