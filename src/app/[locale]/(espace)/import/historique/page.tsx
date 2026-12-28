import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { TableauHistorique } from "@/modules/importation/composants/tableau-historique";
import { lireImports } from "@/modules/importation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Historique des imports" };

/** M5 – CU03 : historique des imports, sans le contenu des fichiers. */
export default function PageHistoriqueImports({
  searchParams,
}: PageProps<"/[locale]/import/historique">) {
  return (
    <PageContainer>
      <PageHeader
        title="Historique des imports"
        description="Fichiers téléversés, les plus récents d’abord, avec leur rapport. Le contenu d’un fichier est effacé après sa validation."
        actions={
          <Link href={ROUTES.importation} className={buttonVariants({ variant: "secondary" })}>
            <ArrowLeft />
            Nouvel import
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ExigerPermission permissions={["DONNEES_IMPORTER", "RATTRAPAGE_SAISIR"]}>
          <Contenu searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu({
  searchParams,
}: Pick<PageProps<"/[locale]/import/historique">, "searchParams">) {
  const brut = Number((await searchParams).page);
  const page = Number.isInteger(brut) && brut >= 1 ? brut : 1;
  const [moi, donnees] = await Promise.all([lireMoi(), lireImports({}, page)]);
  return (
    <TableauHistorique
      page={page}
      donnees={donnees}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
    />
  );
}
