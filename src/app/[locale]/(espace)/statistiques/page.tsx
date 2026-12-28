import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import {
  type DonneesStatistiques,
  EcranStatistiques,
} from "@/modules/documents/composants/ecran-statistiques";
import {
  lireStatistiques,
  lireStatistiquesJury,
  lireStatistiquesRattrapage,
} from "@/modules/documents/serveur";
import { lireFiltres, lireVue } from "@/modules/documents/statistiques";
import type { FiltresStatistiques, VueStatistiques } from "@/modules/documents/types";
import { lireAnnees, lireFilieres, lireNiveaux } from "@/modules/referentiel/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("statistiques") };
}

/**
 * M8 – CU10 : statistiques des délibérations pré-délibérées accessibles avec STATS_CONSULTER
 * (rôle sur le niveau, ou présidence du jury), sans donnée nominative ; export XLSX. Trois
 * onglets (`?vue=`) : vue d'ensemble, UE et rattrapage, décisions du jury (décision 0031 de l'API).
 */
export default async function PageStatistiques({
  searchParams,
}: PageProps<"/[locale]/statistiques">) {
  const t = await getTranslations("commun.pages");
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader title={t("statistiques")} description={t("statistiquesDetail")} />
        <Suspense fallback={<Squelette />}>
          <ExigerPermission permissions={["STATS_CONSULTER"]} jury>
            <Contenu searchParams={searchParams} />
          </ExigerPermission>
        </Suspense>
      </div>
    </PageContainer>
  );
}

async function Contenu({
  searchParams,
}: Pick<PageProps<"/[locale]/statistiques">, "searchParams">) {
  const recherche = await searchParams;
  const filtres = lireFiltres(recherche);
  const [donnees, annees, niveaux, filieres, moi] = await Promise.all([
    lireDonnees(lireVue(recherche), filtres),
    lireAnnees(),
    lireNiveaux(),
    lireFilieres(),
    lireMoi(),
  ]);
  return (
    <EcranStatistiques
      donnees={donnees}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      filtres={filtres}
      annees={annees.map((a) => ({ id: a.id, code: a.code }))}
      niveaux={niveaux.map((n) => ({ id: n.id, code: n.code, libelle: n.libelle }))}
      filieres={filieres.map((f) => ({ id: f.id, code: f.code, libelle: f.libelle }))}
    />
  );
}

async function lireDonnees(
  vue: VueStatistiques,
  filtres: FiltresStatistiques,
): Promise<DonneesStatistiques> {
  switch (vue) {
    case "rattrapage":
      return { vue, stats: await lireStatistiquesRattrapage(filtres) };
    case "jury":
      return { vue, stats: await lireStatistiquesJury(filtres) };
    default:
      return { vue: "ensemble", stats: await lireStatistiques(filtres) };
  }
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
