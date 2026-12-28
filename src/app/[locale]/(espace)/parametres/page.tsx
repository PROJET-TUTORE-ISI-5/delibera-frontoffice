import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { OngletsParametres } from "@/components/espace/onglets-parametres";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/lib/routes";
import { anneeParDefaut } from "@/modules/referentiel/libelles";
import { lireAnnees } from "@/modules/referentiel/serveur";
import { EcranParametres } from "@/modules/regles/composants/ecran-parametres";
import { lireJeuxParametres } from "@/modules/regles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("regles.pages"))("titres.parametres") };
}

/** M4 – CU13 : jeux de paramètres de délibération (SPEC.md du module regles), PARAM_GERER. */
export default async function PageParametres() {
  const t = await getTranslations("regles.pages");
  return (
    <PageContainer>
      <PageHeader
        title={t("reglesEtParametres")}
        description={t("description")}
        actions={
          <Link
            href={ROUTES.nouveauJeuParametres}
            className={buttonVariants({ variant: "primary" })}
          >
            <Plus />
            {t("nouveauJeu")}
          </Link>
        }
      />
      <Suspense fallback={null}>
        <OngletsParametres actif="parametres" />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ExigerPermission permissions={["PARAM_GERER"]}>
          <Liste />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Liste() {
  const [jeux, annees] = await Promise.all([lireJeuxParametres(), lireAnnees()]);
  const triees = [...annees].sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
  return (
    <EcranParametres
      jeux={jeux}
      annees={triees.map((a) => ({ id: a.id, code: a.code, libelle: a.code }))}
      anneeParDefaut={anneeParDefaut(triees)?.id}
    />
  );
}
