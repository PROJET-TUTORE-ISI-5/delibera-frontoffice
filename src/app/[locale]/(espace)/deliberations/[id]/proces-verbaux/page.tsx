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
import { lireTexte } from "@/i18n/serveur";
import { peutSurDeliberation } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { cheminDeliberation, STATUTS } from "@/modules/deliberation/libelles";
import { lireDeliberation, lireSituations } from "@/modules/deliberation/serveur";
import { EcranProcesVerbaux } from "@/modules/documents/composants/ecran-proces-verbaux";
import { lireProcesVerbaux } from "@/modules/documents/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.pv") };
}

/**
 * M8 – CU09 : procès-verbaux, listes par décision et relevés d'une délibération. Générer et
 * télécharger les listes : PV_GENERER ; consulter : DOSSIER_CONSULTER ; signer : président.
 */
export default function PageProcesVerbaux({
  params,
}: PageProps<"/[locale]/deliberations/[id]/proces-verbaux">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <ExigerPermission permissions={["PV_GENERER", "DOSSIER_CONSULTER"]} jury>
          <Contenu params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({
  params,
}: Pick<PageProps<"/[locale]/deliberations/[id]/proces-verbaux">, "params">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [moi, d, pvs, situations] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireProcesVerbaux(id),
    lireSituations(id),
  ]);
  const fuseau = moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT;
  const president = moi.jurys.some((j) => j.deliberationId === id && j.qualite === "PRESIDENT");
  const t = await getTranslations("deliberation.pages");
  const texte = await lireTexte();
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
                <BreadcrumbPage>{t("titres.pv")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titres.pv")}
        description={t("descPv", {
          niveau: d.niveauCode,
          annee: d.anneeCode,
          statut: texte(STATUTS[d.statut].libelle),
        })}
      />
      {pvs ? (
        <EcranProcesVerbaux
          deliberation={d}
          pvs={pvs}
          situations={situations}
          peutGenerer={peutSurDeliberation(moi, "PV_GENERER", id)}
          peutSigner={president && peutSurDeliberation(moi, "PV_GENERER", id)}
          fuseau={fuseau}
        />
      ) : (
        <Alert variant="warning">
          <AlertDescription>{t("pvReserves")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
