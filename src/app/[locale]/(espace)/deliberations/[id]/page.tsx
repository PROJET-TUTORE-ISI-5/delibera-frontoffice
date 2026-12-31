import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Badge } from "@/components/ui/badge";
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
import { config } from "@/lib/config";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { lireFormatage } from "@/i18n/formatage-serveur";
import { lireTexte, lireTraducteurLibre } from "@/i18n/serveur";
import { aUneDesPermissions, peutSurDeliberation } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { TableauDeBord } from "@/modules/deliberation/composants/tableau-de-bord";
import { STATUTS } from "@/modules/deliberation/libelles";
import { lireControles, lireDeliberation, lireSituations } from "@/modules/deliberation/serveur";
import { lireProcesVerbaux } from "@/modules/documents/serveur";
import { dernierPvSigne, texteSeuils } from "@/modules/deliberation/reperes";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.suivi") };
}

/** M7 – CU04, CU05 : tableau de bord d'une délibération (maquette 1). */
export default function PageDeliberation({ params }: PageProps<"/[locale]/deliberations/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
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

async function Contenu({ params }: Pick<PageProps<"/[locale]/deliberations/[id]">, "params">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [moi, deliberation, situations, controles] = await Promise.all([
    lireMoi(),
    lireDeliberation(id),
    lireSituations(id),
    lireControles(id),
  ]);
  const statut = STATUTS[deliberation.statut];
  const t = await getTranslations("deliberation.pages");
  const texte = await lireTexte();
  // PV signé : seulement après la clôture ; null sans droit de lecture des PV (403).
  const pvs =
    deliberation.statut === "CLOTUREE" || deliberation.statut === "ROUVERTE"
      ? await lireProcesVerbaux(id)
      : null;
  const seuils = texteSeuils(
    await lireTraducteurLibre(),
    await lireFormatage(),
    deliberation.regles,
  );
  const peutLancer = aUneDesPermissions(moi, ["PREDELIB_LANCER"]);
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
              <BreadcrumbItem>{deliberation.anneeCode}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>
                  {t("filDeliberation", { niveau: deliberation.niveauCode })}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            {t("titres.suivi")}
            <Badge variant={statut.variant}>{texte(statut.libelle)}</Badge>
          </span>
        }
        description={[
          deliberation.niveauCode,
          deliberation.cycleLibelle,
          deliberation.anneeCode,
          t("nDossiers", { n: situations.length }),
          seuils,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      <TableauDeBord
        deliberation={deliberation}
        situations={situations}
        peutLancer={peutLancer}
        peutOuvrirSeance={peutLancer || peutSurDeliberation(moi, "DELIB_VALIDER", id)}
        peutStatuer={moi.jurys.some((j) => j.deliberationId === id)}
        peutValider={peutSurDeliberation(moi, "DELIB_VALIDER", id)}
        peutPublier={peutSurDeliberation(moi, "PV_GENERER", id)}
        peutComposerJury={aUneDesPermissions(moi, ["JURY_CONSTITUER"])}
        peutDocuments={
          aUneDesPermissions(moi, ["PV_GENERER", "DOSSIER_CONSULTER"]) ||
          moi.jurys.some((j) => j.deliberationId === id)
        }
        peutReclamations={
          aUneDesPermissions(moi, ["RECLAMATION_TRAITER"]) ||
          peutSurDeliberation(moi, "REOUVERTURE_AUTORISER", id)
        }
        pvSigne={dernierPvSigne(pvs)}
        controles={controles}
        peutSimuler={
          aUneDesPermissions(moi, ["DOSSIER_CONSULTER"]) ||
          moi.jurys.some((j) => j.deliberationId === id)
        }
        fictif={config.sessionFictive}
        fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      />
    </div>
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-16 w-1/2" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
