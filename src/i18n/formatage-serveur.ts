import "server-only";

import { getLocale } from "next-intl/server";

import { creerFormatage, type Formatage } from "@/lib/format";

/** Mise en forme dans la langue de l'interface, pour un Server Component asynchrone. */
export async function lireFormatage(): Promise<Formatage> {
  return creerFormatage(await getLocale());
}
