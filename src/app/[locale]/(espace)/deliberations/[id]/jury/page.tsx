import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PageContainer } from "@/components/ui/app-shell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { lireFormatage } from "@/i18n/formatage-serveur";
import { lireTexte } from "@/i18n/serveur";
import { ROUTES } from "@/lib/routes";
import { CompositionJury } from "@/modules/deliberation/composants/composition-jury";
import { cheminDeliberation, STATUTS } from "@/modules/deliberation/libelles";
import { lireComptesDesignables, lireDeliberation } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.jury") };
}

/** M7 – CU17 : composition du jury d'une délibération. */
export default function PageJury({ params }: PageProps<"/[locale]/deliberations/[id]/jury">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <ExigerPermission permissions={["JURY_CONSTITUER"]}>
          <Contenu params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({ params }: Pick<PageProps<"/[locale]/deliberations/[id]/jury">, "params">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [moi, deliberation, comptes] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireComptesDesignables(id),
  ]);
  const fuseau = moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT;
  const t = await getTranslations("deliberation.pages");
  const texte = await lireTexte();
  const { formaterDate } = await lireFormatage();
  const d = deliberation;
  const reperes = [
    texte(STATUTS[d.statut].libelle),
    d.datePreDeliberation
      ? t("preDelibereeLe", { date: formaterDate(`${d.datePreDeliberation}Z`, fuseau) })
      : null,
    d.dateSeance ? t("seanceOuverteLe", { date: formaterDate(`${d.dateSeance}Z`, fuseau) }) : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.deliberations}>{t("titres.deliberations")}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={cheminDeliberation(id)}>
                    {d.niveauCode} · {d.anneeCode}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t("filJury")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titreJury", { niveau: d.niveauCode, annee: d.anneeCode })}
        description={reperes.join(" · ")}
      />
      {comptes ? (
        <CompositionJury deliberation={d} comptes={comptes} fuseau={fuseau} />
      ) : (
        <Alert variant="warning">
          <AlertTitle>{t("comptesInaccessibles")}</AlertTitle>
          <AlertDescription>{t("horsPerimetreJury")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
