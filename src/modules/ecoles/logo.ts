import { api } from "@/lib/api/client";
import { estErreurApi } from "@/lib/api/probleme";

import { controlerLogo, estRefusLogo, MESSAGES_LOGO } from "./logo-controle";

/**
 * Logo de l'école (décision 0034 de l'API), depuis le navigateur, par le relais : celui de l'école
 * de l'utilisateur (`ecoleId` absent, PARAM_GERER) ou celui d'une école de la console
 * (ECOLE_GERER). En session fictive, le relais joue ces routes.
 */

function chemin(ecoleId?: number): `/${string}` {
  return ecoleId === undefined ? "/ecoles/courante/logo" : `/ecoles/${ecoleId}/logo`;
}

/** Adresse de l'image ; `version` force le rechargement après un changement. */
export function urlLogo(ecoleId?: number, version?: number): string {
  return api.url(chemin(ecoleId), version ? { v: version } : undefined);
}

export type ResultatLogo = { ok: true } | { ok: false; message: string };

/** Contrôle le fichier dans le navigateur, puis le dépose ; l'API refait le contrôle. */
export async function deposerLogo(fichier: File, ecoleId?: number): Promise<ResultatLogo> {
  const controle = controlerLogo(new Uint8Array(await fichier.arrayBuffer()));
  if (estRefusLogo(controle)) return { ok: false, message: MESSAGES_LOGO[controle] };
  const formulaire = new FormData();
  formulaire.set("fichier", fichier);
  try {
    await api.televerser(chemin(ecoleId), formulaire, "PUT");
    return { ok: true };
  } catch (erreur) {
    return { ok: false, message: message(erreur) };
  }
}

export async function retirerLogo(ecoleId?: number): Promise<ResultatLogo> {
  try {
    await api.delete(chemin(ecoleId));
    return { ok: true };
  } catch (erreur) {
    return { ok: false, message: message(erreur) };
  }
}

function message(erreur: unknown): string {
  if (!estErreurApi(erreur)) return "ecoles.serveur.erreurInattendueSurvenueReessayez";
  if (erreur.code && estRefusLogo(erreur.code)) {
    return erreur.probleme.detail ?? MESSAGES_LOGO[erreur.code];
  }
  // Clé du catalogue, traduite par l'écran ; un détail de l'API passe tel quel.
  if (erreur.probleme.detail) return erreur.probleme.detail;
  return STATUTS_CONNUS.includes(erreur.status)
    ? `erreursApi.statuts.${erreur.status}`
    : "erreursApi.inattendue";
}

const STATUTS_CONNUS = [400, 401, 403, 404, 409, 422, 502];
