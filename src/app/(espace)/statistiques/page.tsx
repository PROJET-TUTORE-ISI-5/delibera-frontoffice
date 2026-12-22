import type { Metadata } from "next";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranStatistiques } from "@/modules/documents/composants/ecran-statistiques";
import { lireStatistiques } from "@/modules/documents/serveur";
import { lireFiltres } from "@/modules/documents/statistiques";
import { lireAnnees, lireFilieres, lireNiveaux } from "@/modules/referentiel/serveur";

export const metadata: Metadata = { title: "Statistiques" };

/**
 * M8 – CU10 : statistiques des délibérations pré-délibérées accessibles avec STATS_CONSULTER
 * (rôle sur le niveau, ou présidence du jury), sans donnée nominative ; export XLSX.
 */
export default function PageStatistiques({ searchParams }: PageProps<"/statistiques">) {
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Statistiques"
          description="Délibérations pré-délibérées · indicateurs par niveau, filière et année"
        />
        <Suspense fallback={<Squelette />}>
          <ExigerPermission permissions={["STATS_CONSULTER"]} jury>
            <Contenu searchParams={searchParams} />
          </ExigerPermission>
        </Suspense>
      </div>
    </PageContainer>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/statistiques">, "searchParams">) {
  const filtres = lireFiltres(await searchParams);
  const [stats, annees, niveaux, filieres] = await Promise.all([
    lireStatistiques(filtres),
    lireAnnees(),
    lireNiveaux(),
    lireFilieres(),
  ]);
  return (
    <EcranStatistiques
      stats={stats}
      filtres={filtres}
      annees={annees.map((a) => ({ id: a.id, code: a.code }))}
      niveaux={niveaux.map((n) => ({ id: n.id, code: n.code, libelle: n.libelle }))}
      filieres={filieres.map((f) => ({ id: f.id, code: f.code, libelle: f.libelle }))}
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
