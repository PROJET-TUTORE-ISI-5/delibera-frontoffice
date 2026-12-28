import "server-only";

import { getTranslations } from "next-intl/server";
import type { z } from "zod";

import { estErreurApi } from "@/lib/api/probleme";

import { traduireMessage, type TraducteurLibre } from "./cles";
import { traduireErreur } from "./erreurs";

/**
 * Traductions dans une Server Function (décision 0019) : la langue y est relue dans le cookie
 * (src/i18n/request.ts), les messages renvoyés au formulaire sont donc déjà traduits.
 */

/** Erreurs de validation zod, champ par champ, traduites (clés du catalogue, cles.ts). */
export async function erreursDeValidation(erreur: z.ZodError): Promise<Record<string, string>> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return Object.fromEntries(
    erreur.issues.map((i) => [String(i.path[0] ?? "formulaire"), traduireMessage(t, i.message)]),
  );
}

/** `useTexte` pour un Server Component asynchrone. */
export async function lireTexte(): Promise<(cle: string) => string> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return (cle: string) => traduireMessage(t, cle);
}

/** Le traducteur racine, typé pour les fonctions pures qui reçoivent `t: TraducteurLibre`. */
export async function lireTraducteurLibre(): Promise<TraducteurLibre> {
  return (await getTranslations()) as unknown as TraducteurLibre;
}

/** Message du catalogue (clé complète), dans la langue de l'utilisateur, pour une Server Function. */
export async function texteServeur(cle: string, valeurs?: Record<string, string | number>) {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return traduireMessage(t, valeurs ? `${cle}|${JSON.stringify(valeurs)}` : cle);
}

/**
 * Message d'une erreur levée par un appel à l'API : traduction du code s'il y en a une, sinon le
 * détail de l'API, sinon `parDefaut` (déjà traduit par l'appelant).
 */
export async function messageErreurApi(erreur: unknown, parDefaut: string): Promise<string> {
  if (!estErreurApi(erreur)) return parDefaut;
  const t = await getTranslations("erreursApi");
  if (erreur.code && t.has(`codes.${erreur.code}` as never)) return traduireErreur(t, erreur);
  if (erreur.status === 502) return traduireErreur(t, { status: 502 });
  // Le repli `messageUtilisateur` est le message français du statut : on prend sa traduction.
  if (!erreur.probleme.detail && parDefaut === erreur.messageUtilisateur) {
    return traduireErreur(t, erreur);
  }
  return erreur.probleme.detail ?? parDefaut;
}

/**
 * Traduit le message et les erreurs par champ d'un résultat de Server Function, quand ils portent
 * des clés du catalogue (une clé `erreursApi.statuts.*` inconnue devient le message inattendu) ;
 * un texte de l'API passe tel quel.
 */
export async function traduireResultat<
  R extends { ok: true } | { ok: false; message: string; erreurs?: Record<string, string> },
>(resultat: R): Promise<R> {
  if (resultat.ok) return resultat;
  const texte = await lireTexte();
  const traduire = (m: string) => {
    const v = texte(m);
    return v.startsWith("erreursApi.statuts.") ? texte("erreursApi.inattendue") : v;
  };
  const r = resultat as Extract<R, { ok: false }>;
  return {
    ...r,
    message: traduire(r.message),
    ...(r.erreurs
      ? { erreurs: Object.fromEntries(Object.entries(r.erreurs).map(([k, v]) => [k, traduire(v)])) }
      : {}),
  };
}
