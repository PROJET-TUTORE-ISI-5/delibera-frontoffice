import type { Metadata } from "next";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { EcranReferentiel } from "@/modules/referentiel/composants/ecran-referentiel";
import { lireCycles, lireNiveaux } from "@/modules/referentiel/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Référentiel académique" };

/**
 * M3 – CU01 : référentiel académique de l'école (SPEC.md du module referentiel). Lot A : cycles,
 * niveaux et chaîne des niveaux suivants (docs/integration-m3-referentiel.md).
 */
export default function PageReferentiel({ searchParams }: PageProps<"/referentiel">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["REFERENTIEL_GERER"]}>
          <Referentiel searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Referentiel({ searchParams }: Pick<PageProps<"/referentiel">, "searchParams">) {
  const { cycle } = await searchParams;
  const [moi, cycles, niveaux] = await Promise.all([lireMoi(), lireCycles(), lireNiveaux()]);
  return (
    <EcranReferentiel
      cycles={cycles}
      niveaux={niveaux}
      cycleInitial={valeurParametre(cycle) || undefined}
      codeEcole={moi.ecole?.code}
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-9 w-96" />
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}
