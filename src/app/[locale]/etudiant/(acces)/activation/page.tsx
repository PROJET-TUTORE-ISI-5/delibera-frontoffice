import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { adresseCourante } from "@/lib/session/serveur";
import { BandeauVitrine } from "@/modules/ecoles/composants/bandeau-vitrine";

import { EcranActivationEtudiant } from "@/modules/portail/etudiant/composants/ecrans-acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.acces"))("activationTitre") };
}

export default function PageActivationEtudiant() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Activation />
    </Suspense>
  );
}

/** Sur l'adresse d'une école (décision 0053 de l'API), son code est déjà rempli. */
async function Activation() {
  const { codeEcole } = await adresseCourante();
  return (
    <BandeauVitrine>
      <EcranActivationEtudiant codeEcole={codeEcole} />
    </BandeauVitrine>
  );
}
