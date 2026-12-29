import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/ui/page-header";
import { EcranDettes } from "@/modules/portail/etudiant/composants/ecran-dettes";
import { lireDettes } from "@/modules/portail/etudiant/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.coquille"))("dettes") };
}

export default async function PageDettesEtudiant() {
  const [t, dettes] = await Promise.all([getTranslations("portail.etudiant.dettes"), lireDettes()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("titre")} description={t("description")} />
      <EcranDettes dettes={dettes} />
    </div>
  );
}
