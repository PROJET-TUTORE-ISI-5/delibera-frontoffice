import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { valeurParametre } from "@/lib/routes";
import { lireMoi } from "@/modules/securite/serveur";
import { EcranUtilisateurs } from "@/modules/securite/utilisateurs/composants/ecran-utilisateurs";
import {
  lireCompte,
  lireComptes,
  lireOptionsAffectation,
} from "@/modules/securite/utilisateurs/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("utilisateurs") };
}

/** M1 – CU12 : comptes de l'école, rôles avec périmètre et période (SPEC.md du module securite). */
export default function PageUtilisateurs({ searchParams }: PageProps<"/[locale]/utilisateurs">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["UTILISATEUR_GERER"]}>
          <Comptes searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Comptes({
  searchParams,
}: Pick<PageProps<"/[locale]/utilisateurs">, "searchParams">) {
  const { compte } = await searchParams;
  // Rendu à chaque requête : « Aujourd’hui, 08:12 » dépend de l'heure (et les comptes changent).
  await connection();
  const idFiche = valeurParametre(compte);
  const moi = await lireMoi();
  const [comptes, options, fiche] = await Promise.all([
    lireComptes(),
    lireOptionsAffectation(moi.ecole?.nom ?? ""),
    idFiche ? lireCompte(Number(idFiche)) : Promise.resolve(undefined),
  ]);
  return (
    <EcranUtilisateurs
      comptes={comptes}
      options={options}
      fiche={fiche}
      moiId={moi.id}
      codeEcole={moi.ecole?.code}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      maintenant={new Date().toISOString()}
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-18" />
        ))}
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
