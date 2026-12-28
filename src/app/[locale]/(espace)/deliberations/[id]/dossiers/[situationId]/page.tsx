import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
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
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { DossierEtudiant } from "@/modules/deliberation/composants/dossier-etudiant";
import { cheminDeliberation } from "@/modules/deliberation/libelles";
import { lireDeliberation, lireDossier } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.dossier") };
}

/** M7 – CU05, CU06 : dossier d'un étudiant et décision du jury (maquette 2, page dédiée). */
export default function PageDossier({
  params,
}: PageProps<"/[locale]/deliberations/[id]/dossiers/[situationId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <ExigerPermission
          permissions={["DOSSIER_CONSULTER", "PREDELIB_LANCER", "JURY_CONSTITUER"]}
          jury
        >
          <Contenu params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({
  params,
}: Pick<PageProps<"/[locale]/deliberations/[id]/dossiers/[situationId]">, "params">) {
  const brut = await params;
  const id = Number(brut.id);
  const situationId = Number(brut.situationId);
  if (![id, situationId].every((n) => Number.isInteger(n) && n > 0)) notFound();
  const [moi, deliberation, dossier] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireDossier(situationId),
  ]);
  if (dossier.deliberationId !== id) notFound();
  const s = dossier.situation;
  const t = await getTranslations("deliberation.pages");
  // Statuer et relever : membre du jury de cette délibération (A8), pas un rôle.
  const juge = moi.jurys.some((j) => j.deliberationId === id);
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
                    {deliberation.niveauCode} · {deliberation.anneeCode}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{s.matricule}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={`${s.nom} ${s.prenom}`}
        description={`${s.matricule} · ${deliberation.niveauCode} · ${deliberation.anneeCode}`}
      />
      <DossierEtudiant
        dossier={dossier}
        statut={deliberation.statut}
        peutStatuer={juge}
        peutRecalculer={juge || aUneDesPermissions(moi, ["PREDELIB_LANCER"])}
        fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      />
    </div>
  );
}
