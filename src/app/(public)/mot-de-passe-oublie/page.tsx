import type { Metadata } from "next";

import { EcranMotDePasseOublie } from "@/modules/securite/composants/ecrans-mot-de-passe";

export const metadata: Metadata = { title: "Mot de passe oublié" };

/** CU18 – Réinitialiser son mot de passe : demande du lien (30 min, usage unique). */
export default function PageMotDePasseOublie() {
  return <EcranMotDePasseOublie />;
}
