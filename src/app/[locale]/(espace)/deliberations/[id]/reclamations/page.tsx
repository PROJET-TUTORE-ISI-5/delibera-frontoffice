import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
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
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { lireFormatage } from "@/i18n/formatage-serveur";
import { lireTexte } from "@/i18n/serveur";
import { aUneDesPermissions, peutSurDeliberation } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { EcranReclamations } from "@/modules/deliberation/composants/ecran-reclamations";
import { cheminDeliberation, STATUTS } from "@/modules/deliberation/libelles";
import { lireDeliberation, lireReclamations, lireSituations } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.reclamations") };
}

/**
 * M7 – CU14 : réclamations d'une délibération publiée et réouverture. Le gestionnaire
 * (RECLAMATION_TRAITER) les traite ; le président du jury autorise la réouverture.
 */
export default function PageReclamations({
  params,
}: PageProps<"/[locale]/deliberations/[id]/reclamations">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <ExigerPermission permissions={["RECLAMATION_TRAITER"]} jury>
          <Contenu params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({
  params,
}: Pick<PageProps<"/[locale]/deliberations/[id]/reclamations">, "params">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [moi, d, reclamations, situations] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireReclamations(id),
    lireSituations(id),
  ]);
  const fuseau = moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT;
  const t = await getTranslations("deliberation.pages");
  const texte = await lireTexte();
  const { formaterDate } = await lireFormatage();
  const reperes = [
    texte(STATUTS[d.statut].libelle),
    d.datePublication
      ? t("resultatsPubliesLe", { date: formaterDate(d.datePublication, fuseau) })
      : t("resultatsNonPublies"),
  ];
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
                <BreadcrumbPage>{t("titres.reclamations")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titres.reclamations")}
        description={`${d.niveauCode} · ${d.anneeCode} · ${reperes.join(" · ")}`}
      />
      {reclamations ? (
        <EcranReclamations
          deliberation={d}
          reclamations={reclamations}
          situations={situations}
          peutTraiter={aUneDesPermissions(moi, ["RECLAMATION_TRAITER"])}
          peutAutoriser={peutSurDeliberation(moi, "REOUVERTURE_AUTORISER", id)}
          fuseau={fuseau}
        />
      ) : (
        <Alert variant="warning">
          <AlertDescription>{t("reclamationsReservees")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
