import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/ui/page-header";
import { EcranParcours } from "@/modules/portail/etudiant/composants/ecran-parcours";
import { lireParcours } from "@/modules/portail/etudiant/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.coquille"))("resultats") };
}

export default async function PageParcoursEtudiant() {
  const [t, annees] = await Promise.all([
    getTranslations("portail.etudiant.parcours"),
    lireParcours(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("titre")} description={t("description")} />
      <EcranParcours annees={annees} />
    </div>
  );
}
