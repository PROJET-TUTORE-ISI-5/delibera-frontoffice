import "server-only";

import type { ErreurApi } from "@/lib/api/probleme";
import { ROUTES } from "@/lib/routes";
import { estJetonsSession } from "@/lib/session/cookies";
import { memoriserCodeEnAttente, ouvrirSession } from "@/lib/session/serveur";

import { CODES_SECURITE, titulaireDe, type EcranRefus, type ResultatConnexion } from "./types";

/**
 * Étapes communes à la connexion par mot de passe (actions.ts) et par Google (retour OAuth).
 * Hors du fichier "use server" : ces fonctions ne doivent pas pouvoir être appelées du navigateur.
 */

/**
 * Écran dédié d'après le code d'erreur de l'API : compte désactivé, école suspendue, compte
 * verrouillé. L'API ne renvoie ces codes qu'une fois l'identité vérifiée.
 */
export function ecranDeRefus(erreur: ErreurApi): EcranRefus | undefined {
  const titulaire = titulaireDe(erreur.probleme.titulaire);
  if (erreur.code === CODES_SECURITE.COMPTE_DESACTIVE) return { type: "desactive", titulaire };
  if (erreur.code === CODES_SECURITE.ECOLE_SUSPENDUE) return { type: "suspendue", titulaire };
  if (erreur.code === CODES_SECURITE.COMPTE_VERROUILLE) {
    const deverrouillageA = erreur.probleme.deverrouillageA;
    return {
      type: "verrouille",
      titulaire,
      deverrouillageA: typeof deverrouillageA === "string" ? deverrouillageA : undefined,
    };
  }
  return undefined;
}

/**
 * Suite du parcours une fois l'identité vérifiée : code de double authentification, changement
 * imposé du mot de passe, ou page demandée. Renvoie le chemin où aller (sans basePath), ou
 * `undefined` si la réponse de l'API est inattendue.
 */
export async function poursuivreConnexion(
  resultat: ResultatConnexion,
  suite: string,
): Promise<string | undefined> {
  if (resultat.doubleAuthentificationRequise && resultat.jetonIntermediaire) {
    await memoriserCodeEnAttente(resultat.jetonIntermediaire);
    return `${ROUTES.codeConnexion}?suite=${encodeURIComponent(suite)}`;
  }
  if (!estJetonsSession(resultat.jetons)) return undefined;
  await ouvrirSession(resultat.jetons);
  return resultat.doitChangerMotDePasse ? ROUTES.changerMotDePasse : suite;
}
