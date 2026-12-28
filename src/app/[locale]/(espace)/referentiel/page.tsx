import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import {
  EcranReferentiel,
  type DonneesAnnee,
} from "@/modules/referentiel/composants/ecran-referentiel";
import { anneeParDefaut, identifiantParametre } from "@/modules/referentiel/libelles";
import {
  lireAnnees,
  lireCatalogue,
  lireClasses,
  lireCycles,
  lireFilieres,
  lireMaquettes,
  lireNiveaux,
  lireSemestres,
  lireSessions,
  lireSpecialites,
} from "@/modules/referentiel/serveur";
import type { AnneeVue } from "@/modules/referentiel/types";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("referentiel.ecrans"))("referentielAcademique") };
}

/**
 * M3 – CU01 : référentiel académique de l'école (SPEC.md du module referentiel) : structure,
 * années, classes, catalogue et maquettes (docs/integration-m3-referentiel.md).
 */
export default function PageReferentiel({ searchParams }: PageProps<"/[locale]/referentiel">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["REFERENTIEL_GERER"]}>
          <Referentiel searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Referentiel({
  searchParams,
}: Pick<PageProps<"/[locale]/referentiel">, "searchParams">) {
  const { onglet, cycle, annee, niveau } = await searchParams;
  const [moi, cycles, niveaux, filieres, specialites, annees, ues, ecs] = await Promise.all([
    lireMoi(),
    lireCycles(),
    lireNiveaux(),
    lireFilieres(),
    lireSpecialites(),
    lireAnnees(),
    lireCatalogue("ues"),
    lireCatalogue("ecs"),
  ]);
  // Année demandée, sinon l'année ouverte, sinon la plus récente.
  const anneeAffichee = anneeParDefaut(annees, identifiantParametre(valeurParametre(annee)));
  const donneesAnnee = anneeAffichee ? await lireDonneesAnnee(anneeAffichee) : undefined;
  return (
    <EcranReferentiel
      cycles={cycles}
      niveaux={niveaux}
      filieres={filieres}
      specialites={specialites}
      annees={annees}
      donneesAnnee={donneesAnnee}
      ues={ues}
      ecs={ecs}
      ongletInitial={valeurParametre(onglet)}
      cycleInitial={identifiantParametre(valeurParametre(cycle))}
      niveauInitial={identifiantParametre(valeurParametre(niveau))}
      codeEcole={moi.ecole?.code}
    />
  );
}

/** Semestres, sessions, classes et maquettes de l'année affichée. */
async function lireDonneesAnnee(annee: AnneeVue): Promise<DonneesAnnee> {
  const [semestres, sessions, classes, maquettes] = await Promise.all([
    lireSemestres(annee.id),
    lireSessions(annee.id),
    lireClasses(annee.id),
    lireMaquettes(annee.id),
  ]);
  return { annee, semestres, sessions, classes, maquettes };
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-9 w-96" />
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}
