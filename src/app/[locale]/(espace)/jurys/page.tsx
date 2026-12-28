import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranJurys } from "@/modules/deliberation/composants/ecran-jurys";
import { lireDeliberations } from "@/modules/deliberation/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("jurys") };
}

/**
 * M7 – CU17 : jury de chaque délibération visible ; la constitution se fait sur la page du jury
 * de la délibération (JURY_CONSTITUER).
 */
export default async function PageJurys() {
  const t = await getTranslations("commun.pages");
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader title={t("jurys")} description={t("jurysDetail")} />
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <ExigerPermission permissions={["JURY_CONSTITUER"]}>
            <Contenu />
          </ExigerPermission>
        </Suspense>
      </div>
    </PageContainer>
  );
}

async function Contenu() {
  return <EcranJurys deliberations={await lireDeliberations()} />;
}
