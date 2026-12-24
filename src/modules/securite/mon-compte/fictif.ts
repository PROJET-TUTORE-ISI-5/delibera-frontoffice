import "server-only";

import type { Moi } from "../types";
import type { ApplicationReponse, SessionReponse } from "./types";

/**
 * « Mon compte » en session fictive (DELIBERA_SESSION_FICTIVE, développement seulement) : de quoi
 * essayer l'écran sans l'API, avec les formes de ses réponses. L'état vit en mémoire jusqu'au
 * redémarrage du serveur de développement.
 *
 * Pour voir les refus : le mot de passe actuel « Mauvais2026 » est refusé
 * (MOT_DE_PASSE_ACTUEL_INCORRECT), le code « 000000 » aussi (CODE_INVALIDE).
 */

export const MOT_DE_PASSE_ACTUEL_REFUSE = "Mauvais2026";
export const CODE_REFUSE = "000000";

const MINUTE = 60 * 1000;
const ilYA = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();

type EtatFictif = {
  sessions: SessionReponse[];
  creeLe: string;
  motDePasseModifieLe: string;
  applicationEnregistreeLe: string;
  changementEnAttente: boolean;
};

let etat: EtatFictif | undefined;

function lire(): EtatFictif {
  etat ??= {
    sessions: [
      {
        id: 1,
        appareil:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        adresseIp: "192.0.2.10",
        ouverteLe: ilYA(25),
        derniereActivite: ilYA(0),
        courante: true,
      },
      {
        id: 2,
        appareil:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
        adresseIp: "192.0.2.24",
        ouverteLe: ilYA(16 * 60),
        derniereActivite: ilYA(15 * 60),
        courante: false,
      },
    ],
    creeLe: ilYA(120 * 24 * 60),
    motDePasseModifieLe: ilYA(90 * 24 * 60),
    applicationEnregistreeLe: ilYA(60 * 24 * 60),
    changementEnAttente: false,
  };
  return etat;
}

/** Champs de « Mon compte » ajoutés à MOI_FICTIF par lireMoi. */
export function compteFictif(): Pick<
  Moi,
  "creeLe" | "motDePasseModifieLe" | "doubleAuthentification"
> {
  const e = lire();
  return {
    creeLe: e.creeLe,
    motDePasseModifieLe: e.motDePasseModifieLe,
    doubleAuthentification: { exigee: true, enregistreeLe: e.applicationEnregistreeLe },
  };
}

export function sessionsFictives(): SessionReponse[] {
  return lire().sessions;
}

/** Comme l'API : les autres sessions sont fermées, la courante reste ouverte. */
export function changerMotDePasseFictif(motDePasseActuel: string): boolean {
  if (motDePasseActuel === MOT_DE_PASSE_ACTUEL_REFUSE) return false;
  const e = lire();
  e.motDePasseModifieLe = new Date().toISOString();
  e.sessions = e.sessions.filter((s) => s.courante);
  return true;
}

export function fermerSessionFictive(id: number): boolean {
  const e = lire();
  const avant = e.sessions.length;
  e.sessions = e.sessions.filter((s) => s.id !== id);
  return e.sessions.length < avant;
}

export function fermerAutresSessionsFictives(): number {
  const e = lire();
  const avant = e.sessions.length;
  e.sessions = e.sessions.filter((s) => s.courante);
  return avant - e.sessions.length;
}

/** Code de l'application actuelle, puis clé et URI de la nouvelle ; undefined si le code est faux. */
export function demarrerChangementFictif(code: string): ApplicationReponse | undefined {
  if (code === CODE_REFUSE) return undefined;
  lire().changementEnAttente = true;
  return {
    secret: "KRSXG5CTMVRXEZLU",
    uri: "otpauth://totp/D%C3%A9lib%C3%A9ra%20(ECO):session.fictive%40exemple.cm?secret=KRSXG5CTMVRXEZLU&issuer=D%C3%A9lib%C3%A9ra%20(ECO)",
  };
}

/** Activation d'une application par un compte qui n'en a pas (décision 0038 de l'API). */
export function demarrerActivationFictive(): ApplicationReponse {
  lire().changementEnAttente = true;
  return {
    secret: "KRSXG5CTMVRXEZLU",
    uri: "otpauth://totp/D%C3%A9lib%C3%A9ra%20(ECO):session.fictive%40exemple.cm?secret=KRSXG5CTMVRXEZLU&issuer=D%C3%A9lib%C3%A9ra%20(ECO)",
  };
}

export type IssueConfirmationFictive = "confirmee" | "non-demarree" | "code-invalide";

export function confirmerChangementFictif(code: string): IssueConfirmationFictive {
  const e = lire();
  if (!e.changementEnAttente) return "non-demarree";
  if (code === CODE_REFUSE) return "code-invalide";
  e.changementEnAttente = false;
  e.applicationEnregistreeLe = new Date().toISOString();
  return "confirmee";
}
