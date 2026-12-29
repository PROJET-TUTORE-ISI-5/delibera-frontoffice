import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/ui/page-header";
import { EcranReclamations } from "@/modules/portail/etudiant/composants/ecran-reclamations";
import { lireReclamationsEtudiant } from "@/modules/portail/etudiant/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("portail.etudiant.coquille"))("reclamations") };
}

export default async function PageReclamationsEtudiant() {
  const [t, reclamations] = await Promise.all([
    getTranslations("portail.etudiant.reclamations"),
    lireReclamationsEtudiant(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("titre")} description={t("description")} />
      <EcranReclamations reclamations={reclamations} />
    </div>
  );
}
