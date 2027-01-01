import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { adresseCourante } from "@/lib/session/serveur";
import { BandeauVitrine } from "@/modules/ecoles/composants/bandeau-vitrine";
import { EcranConnexionEtudiant } from "@/modules/portail/etudiant/composants/ecrans-acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.acces"))("connexionTitre") };
}

export default function PageConnexionEtudiant({
  searchParams,
}: PageProps<"/[locale]/etudiant/connexion">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Connexion searchParams={searchParams} />
    </Suspense>
  );
}

async function Connexion({
  searchParams,
}: Pick<PageProps<"/[locale]/etudiant/connexion">, "searchParams">) {
  const [{ suite }, { codeEcole }] = await Promise.all([searchParams, adresseCourante()]);
  return (
    <BandeauVitrine>
      <EcranConnexionEtudiant suite={valeurParametre(suite)} codeEcole={codeEcole} />
    </BandeauVitrine>
  );
}
