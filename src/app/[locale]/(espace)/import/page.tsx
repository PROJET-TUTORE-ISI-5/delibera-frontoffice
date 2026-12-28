import { History } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/lib/config";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { AssistantImport } from "@/modules/importation/composants/assistant-import";
import { DerniersImports } from "@/modules/importation/composants/derniers-imports";
import { TYPES } from "@/modules/importation/libelles";
import { lireImports } from "@/modules/importation/serveur";
import { TYPES_DONNEES, type TypeDonnees } from "@/modules/importation/types";
import { lireAnnees } from "@/modules/referentiel/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("importation.pages"))("titres.import") };
}

/**
 * M5 – CU03 et CU07 : import des données en quatre étapes (SPEC.md du module importation).
 * `?type=NOTES_RATTRAPAGE` ouvre l'assistant sur les notes de rattrapage.
 */
export default async function PageImport({ searchParams }: PageProps<"/[locale]/import">) {
  const t = await getTranslations("importation.pages");
  return (
    <PageContainer>
      <PageHeader
        title={t("titres.import")}
        description={t("importDetail")}
        actions={
          <Link
            href={ROUTES.historiqueImports}
            className={buttonVariants({ variant: "secondary" })}
          >
            <History />
            {t("historique")}
          </Link>
        }
      />
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["DONNEES_IMPORTER", "RATTRAPAGE_SAISIR"]}>
          <Contenu searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/[locale]/import">, "searchParams">) {
  const { type } = await searchParams;
  const [moi, annees, derniers] = await Promise.all([
    lireMoi(),
    lireAnnees(),
    lireImports({}, 1, 5),
  ]);
  const typesPermis = TYPES_DONNEES.filter((t) => aUneDesPermissions(moi, [TYPES[t].permission]));
  const typeInitial = TYPES_DONNEES.find((t) => t === type) as TypeDonnees | undefined;
  const fuseau = moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <AssistantImport
        annees={annees.filter((a) => a.statut === "OUVERTE").map(({ id, code }) => ({ id, code }))}
        typesPermis={typesPermis}
        typeInitial={typeInitial}
        fictif={config.sessionFictive}
        fuseau={fuseau}
      />
      <DerniersImports imports={derniers.content} fuseau={fuseau} />
    </div>
  );
}

function Squelette() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Skeleton className="h-[560px] w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}
