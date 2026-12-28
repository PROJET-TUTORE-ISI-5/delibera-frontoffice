import "server-only";

import { getTranslations } from "next-intl/server";
import type { z } from "zod";

import { estErreurApi } from "@/lib/api/probleme";

import { traduireMessage, type TraducteurLibre } from "./cles";
import { traduireErreur } from "./erreurs";

/**
 * Traductions dans une Server Function (décision 0018) : la langue y est relue dans le cookie
 * (src/i18n/request.ts), les messages renvoyés au formulaire sont donc déjà traduits.
 */

/** Erreurs de validation zod, champ par champ, traduites (clés du catalogue, cles.ts). */
export async function erreursDeValidation(erreur: z.ZodError): Promise<Record<string, string>> {
  const t = (await getTranslations()) as unknown as TraducteurLibre;
  return Object.fromEntries(
    erreur.issues.map((i) => [String(i.path[0] ?? "formulaire"), traduireMessage(t, i.message)]),
  );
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
  return erreur.probleme.detail ?? parDefaut;
}
