import { locale as parametreLangue } from "next/root-params";
import { getRequestConfig } from "next-intl/server";

import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import { estLangue, LANGUE_PAR_DEFAUT } from "./langues";

/**
 * Configuration de next-intl pour une requête. La langue vient du segment racine [locale] posé
 * par le proxy (next/root-params) : aucune lecture de cookie ici, le rendu reste compatible avec
 * Cache Components (décision 0002).
 */
export default getRequestConfig(async () => {
  const demandee = await parametreLangue();
  const locale = estLangue(demandee) ? demandee : LANGUE_PAR_DEFAUT;
  return {
    locale,
    timeZone: FUSEAU_PAR_DEFAUT,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
