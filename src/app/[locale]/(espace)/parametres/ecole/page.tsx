import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AccesRefuse, ExigerPermission } from "@/components/espace/acces";
import { OngletsParametres } from "@/components/espace/onglets-parametres";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { OngletEcole } from "@/modules/ecoles/composants/onglet-ecole";
import { lireEcoleCourante } from "@/modules/ecoles/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("ecoles.pages"))("titres.parametres") };
}

/**
 * M2 – Onglet « École » de « Règles et paramètres » (SPEC.md du module ecoles) : l'administrateur
 * d'école (PARAM_GERER) règle son école. Le compte de la plateforme n'a pas d'école : l'API lui
 * répondrait 403.
 */
export default async function PageParametresEcole() {
  const t = await getTranslations("ecoles.pages");
  return (
    <PageContainer>
      <PageHeader title={t("titres.parametres")} description={t("descParametres")} />
      <Suspense fallback={null}>
        <OngletsParametres actif="ecole" />
      </Suspense>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["PARAM_GERER"]}>
          <Reglages />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Reglages() {
  const moi = await lireMoi();
  if (!moi.ecole) return <AccesRefuse />;
  return <OngletEcole ecole={await lireEcoleCourante()} />;
}

function Squelette() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Skeleton className="h-80" />
        <Skeleton className="h-56" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
