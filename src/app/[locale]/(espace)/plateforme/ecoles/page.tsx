import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranEcoles } from "@/modules/ecoles/composants/ecran-ecoles";
import { lireEcoles } from "@/modules/ecoles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("ecoles.pages"))("titres.ecoles") };
}

/**
 * M2 – CU15 : écoles clientes de la plateforme (SPEC.md du module ecoles). Réservé à
 * l'administrateur de la plateforme (ECOLE_GERER) ; un compte d'école reçoit « Accès non autorisé ».
 */
export default function PageEcoles() {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["ECOLE_GERER"]}>
          <Ecoles />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Ecoles() {
  return <EcranEcoles ecoles={await lireEcoles()} />;
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-9 w-96" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
