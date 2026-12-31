import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranReclamations } from "@/modules/portail/etudiant/composants/ecran-reclamations";
import { lireReclamationsEtudiant } from "@/modules/portail/etudiant/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.coquille"))("reclamations") };
}

export default async function PageReclamationsEtudiant() {
  const t = await getTranslations("portail.etudiant.reclamations");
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
  const reclamations = await lireReclamationsEtudiant();
  return <EcranReclamations reclamations={reclamations} />;
}
