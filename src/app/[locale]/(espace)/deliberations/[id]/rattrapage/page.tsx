import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Upload } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageContainer } from "@/components/ui/app-shell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { EcranRattrapage } from "@/modules/deliberation/composants/ecran-rattrapage";
import { cheminDeliberation } from "@/modules/deliberation/libelles";
import { lireDeliberation, lireRattrapage } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.rattrapage") };
}

/**
 * M7 – CU07 : résultats de rattrapage d'une délibération (décision 0032 de l'API). Le
 * gestionnaire (RATTRAPAGE_SAISIR) saisit avant la séance ; le jury et DOSSIER_CONSULTER lisent.
 */
export default function PageRattrapage({
  params,
}: PageProps<"/[locale]/deliberations/[id]/rattrapage">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <ExigerPermission permissions={["RATTRAPAGE_SAISIR", "DOSSIER_CONSULTER"]} jury>
          <Contenu params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({
  params,
}: Pick<PageProps<"/[locale]/deliberations/[id]/rattrapage">, "params">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [moi, d, rattrapage] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireRattrapage(id),
  ]);
  const fuseau = moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT;
  const t = await getTranslations("deliberation.pages");
  const resume = rattrapage?.calculDisponible
    ? t("resumeRattrapage", {
        etudiants: new Set(rattrapage.lignes.map((l) => l.inscriptionAnnuelleId)).size,
        notes: rattrapage.lignes.length,
      })
    : t("notesApresPreDelib");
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
                <BreadcrumbPage>{t("filRattrapage")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titres.rattrapage")}
        description={t("descRattrapage", { niveau: d.niveauCode, annee: d.anneeCode, resume })}
        actions={
          rattrapage?.modifiable ? (
            <Link
              href={`${ROUTES.importation}?type=NOTES_RATTRAPAGE`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <Upload />
              {t("importerRat")}
            </Link>
          ) : undefined
        }
      />
      {rattrapage ? (
        <EcranRattrapage
          key={rattrapage.datePreDeliberation ?? "avant"}
          deliberation={d}
          rattrapage={rattrapage}
          peutRelancer={aUneDesPermissions(moi, ["PREDELIB_LANCER"])}
          fuseau={fuseau}
        />
      ) : (
        <Alert variant="warning">
          <AlertDescription>{t("rattrapageReserve")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
