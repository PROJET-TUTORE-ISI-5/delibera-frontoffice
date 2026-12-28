import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { TableauDeBordPlateforme } from "@/modules/ecoles/composants/tableau-de-bord-plateforme";
import { lireUtilisationPlateforme } from "@/modules/ecoles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("ecoles.pages"))("titres.plateforme") };
}

/**
 * M2 – CU15 : tableau de bord de la console (SPEC.md du module ecoles). Réservé à
 * l'administrateur de la plateforme (ECOLE_GERER) ; des volumes seulement (BNF13).
 */
export default function PagePlateforme() {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["ECOLE_GERER"]}>
          <TableauDeBord />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function TableauDeBord() {
  return <TableauDeBordPlateforme utilisation={await lireUtilisationPlateforme()} />;
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
