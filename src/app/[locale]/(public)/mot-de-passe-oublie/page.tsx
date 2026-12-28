import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EcranMotDePasseOublie } from "@/modules/securite/composants/ecrans-mot-de-passe";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("oubli") };
}

/** CU18 – Réinitialiser son mot de passe : demande du lien (30 min, usage unique). */
export default function PageMotDePasseOublie() {
  return <EcranMotDePasseOublie />;
}
