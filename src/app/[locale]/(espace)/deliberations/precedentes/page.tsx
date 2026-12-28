import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { aUneDesPermissions, estDansUnJury } from "@/lib/permissions";
import { EcranDeliberationsPrecedentes } from "@/modules/deliberation/composants/ecran-deliberations-precedentes";
import { lignesPrecedentes } from "@/modules/deliberation/precedentes";
import { lireDeliberations } from "@/modules/deliberation/serveur";
import { lireStatistiques } from "@/modules/documents/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.precedentes") };
}

/**
 * Délibérations clôturées visibles (DOSSIER_CONSULTER ou jury, filtrées par l'API), par année ;
 * délibérés et admis tirés de GET /statistiques avec STATS_CONSULTER (fiche 0013).
 */
export default async function PageDeliberationsPrecedentes() {
  const t = await getTranslations("deliberation.pages");
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader title={t("titres.precedentes")} description={t("descPrecedentes")} />
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <ExigerPermission permissions={["DOSSIER_CONSULTER"]} jury>
            <Contenu />
          </ExigerPermission>
        </Suspense>
      </div>
    </PageContainer>
  );
}

async function Contenu() {
  const moi = await lireMoi();
  const statistiques = aUneDesPermissions(moi, ["STATS_CONSULTER"]) || estDansUnJury(moi);
  const [deliberations, stats] = await Promise.all([
    lireDeliberations({ statut: "CLOTUREE" }),
    statistiques ? lireStatistiques({}) : Promise.resolve(null),
  ]);
  return (
    <EcranDeliberationsPrecedentes
      lignes={lignesPrecedentes(deliberations, stats?.parNiveau ?? null)}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
    />
  );
}
