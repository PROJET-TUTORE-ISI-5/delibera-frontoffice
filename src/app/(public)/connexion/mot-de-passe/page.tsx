import type { Metadata } from "next";

import { EcranChangementImpose } from "@/modules/securite/composants/ecran-changement-impose";

export const metadata: Metadata = { title: "Changez votre mot de passe" };

/** CU00 – changement du mot de passe imposé à la première connexion (mot de passe provisoire). */
export default function PageChangerMotDePasse() {
  return <EcranChangementImpose />;
}
