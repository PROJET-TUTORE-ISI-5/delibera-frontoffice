import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EcranActivationEtudiant } from "@/modules/portail/etudiant/composants/ecrans-acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.acces"))("activationTitre") };
}

export default function PageActivationEtudiant() {
  return <EcranActivationEtudiant />;
}
