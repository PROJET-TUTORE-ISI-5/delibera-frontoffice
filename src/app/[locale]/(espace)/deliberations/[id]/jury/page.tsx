import type { Metadata } from "next";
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
import { FUSEAU_PAR_DEFAUT, formaterDate } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { CompositionJury } from "@/modules/deliberation/composants/composition-jury";
import { cheminDeliberation, STATUTS } from "@/modules/deliberation/libelles";
import { lireComptesDesignables, lireDeliberation } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Composition du jury" };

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
  const d = deliberation;
  const reperes = [
    STATUTS[d.statut].libelle,
    d.datePreDeliberation
      ? `pré-délibérée le ${formaterDate(`${d.datePreDeliberation}Z`, fuseau)}`
      : null,
    d.dateSeance ? `séance ouverte le ${formaterDate(`${d.dateSeance}Z`, fuseau)}` : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.deliberations}>Délibérations</Link>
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
                <BreadcrumbPage>Jury</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={`Jury · ${d.niveauCode} · ${d.anneeCode}`}
        description={reperes.join(" · ")}
      />
      {comptes ? (
        <CompositionJury deliberation={d} comptes={comptes} fuseau={fuseau} />
      ) : (
        <Alert variant="warning">
          <AlertTitle>Liste des comptes inaccessible</AlertTitle>
          <AlertDescription>
            Ce niveau est hors de votre périmètre de constitution des jurys : vous ne pouvez pas
            lire les comptes désignables. Voyez avec l’administrateur de l’école.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
