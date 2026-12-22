import type { Metadata } from "next";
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

export const metadata: Metadata = { title: "Délibérations précédentes" };

/**
 * Délibérations clôturées visibles (DOSSIER_CONSULTER ou jury, filtrées par l'API), par année ;
 * délibérés et admis tirés de GET /statistiques avec STATS_CONSULTER (fiche 0013).
 */
export default function PageDeliberationsPrecedentes() {
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Délibérations précédentes"
          description="Délibérations clôturées, en lecture seule · chacune couvre la session normale et le rattrapage"
        />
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
