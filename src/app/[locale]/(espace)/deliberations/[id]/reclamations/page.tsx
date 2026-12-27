import type { Metadata } from "next";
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
import { FUSEAU_PAR_DEFAUT, formaterDate } from "@/lib/format";
import { aUneDesPermissions, peutSurDeliberation } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { EcranReclamations } from "@/modules/deliberation/composants/ecran-reclamations";
import { cheminDeliberation, STATUTS } from "@/modules/deliberation/libelles";
import { lireDeliberation, lireReclamations, lireSituations } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Réclamations" };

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
  const reperes = [
    STATUTS[d.statut].libelle,
    d.datePublication
      ? `résultats publiés le ${formaterDate(d.datePublication, fuseau)}`
      : "résultats non publiés",
  ];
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
                <BreadcrumbPage>Réclamations</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Réclamations"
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
          <AlertDescription>
            Les réclamations de cette délibération sont réservées au gestionnaire
            (RECLAMATION_TRAITER) et au président de son jury.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
