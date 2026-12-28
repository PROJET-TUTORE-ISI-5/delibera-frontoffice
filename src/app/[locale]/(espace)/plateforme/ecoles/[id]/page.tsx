import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/lib/routes";
import { FicheEcole } from "@/modules/ecoles/composants/fiche-ecole";
import { lireFicheEcole } from "@/modules/ecoles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("ecoles.pages"))("titres.fiche") };
}

/**
 * M2 – CU15 : fiche d'une école cliente (SPEC.md du module ecoles). Réservé à l'administrateur
 * de la plateforme (ECOLE_GERER) ; des volumes seulement (BNF13).
 */
export default function PageFicheEcole({ params }: PageProps<"/[locale]/plateforme/ecoles/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["ECOLE_GERER"]}>
          <Fiche params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Fiche({ params }: Pick<PageProps<"/[locale]/plateforme/ecoles/[id]">, "params">) {
  const { id } = await params;
  const identifiant = /^\d{1,15}$/.test(id) ? Number(id) : Number.NaN;
  const fiche = Number.isSafeInteger(identifiant) ? await lireFicheEcole(identifiant) : null;
  if (!fiche) return <EcoleIntrouvable />;
  return <FicheEcole fiche={fiche} />;
}

function EcoleIntrouvable() {
  const t = useTranslations("ecoles.pages");
  return (
    <EmptyState
      icon={<SearchX />}
      title={t("introuvable")}
      description={t("introuvableDetail")}
      action={
        <Link href={ROUTES.ecoles} className={buttonVariants({ variant: "secondary" })}>
          {t("retourEcoles")}
        </Link>
      }
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-48" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-72" />
          <Skeleton className="h-64" />
        </div>
      </div>
    </div>
  );
}
