import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { locale as parametreLangue } from "next/root-params";
import { getRequestConfig } from "next-intl/server";

import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import {
  COOKIE_LANGUE,
  estLangue,
  LANGUE_PAR_DEFAUT,
  langueDeLaRequete,
  type Langue,
} from "./langues";

/**
 * Langue de la requête. Pendant le rendu d'une page, elle vient du segment racine [locale] posé
 * par le proxy (next/root-params) : aucune lecture de cookie, le rendu reste compatible avec
 * Cache Components (décision 0002). Next.js refuse les paramètres racine dans une Server Function
 * ou une Route Handler : là, déjà dynamiques, on relit le cookie comme le proxy.
 */
async function langueDeLaRequeteCourante(): Promise<Langue> {
  try {
    const demandee = await parametreLangue();
    return estLangue(demandee) ? demandee : LANGUE_PAR_DEFAUT;
  } catch (erreur) {
    unstable_rethrow(erreur);
    const [jar, entetes] = await Promise.all([cookies(), headers()]);
    return langueDeLaRequete(jar.get(COOKIE_LANGUE)?.value, entetes.get("accept-language"));
  }
}

/** Configuration de next-intl pour une requête (décision 0019). */
export default getRequestConfig(async () => {
  const locale = await langueDeLaRequeteCourante();
  return {
    locale,
    timeZone: FUSEAU_PAR_DEFAUT,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
