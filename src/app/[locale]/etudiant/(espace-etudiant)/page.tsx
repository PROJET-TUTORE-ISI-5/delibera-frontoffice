import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranParcours } from "@/modules/portail/etudiant/composants/ecran-parcours";
import { lireParcours } from "@/modules/portail/etudiant/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.coquille"))("resultats") };
}

export default async function PageParcoursEtudiant() {
  const t = await getTranslations("portail.etudiant.parcours");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("titre")} description={t("description")} />
      {/* Données de la session étudiante : lues par requête, dans un <Suspense>. */}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  const annees = await lireParcours();
  return <EcranParcours annees={annees} />;
}
