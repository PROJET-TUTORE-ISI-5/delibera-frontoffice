import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { OngletsParametres } from "@/components/espace/onglets-parametres";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/lib/routes";
import { anneeParDefaut } from "@/modules/referentiel/libelles";
import { lireAnnees } from "@/modules/referentiel/serveur";
import { EcranParametres } from "@/modules/regles/composants/ecran-parametres";
import { lireJeuxParametres } from "@/modules/regles/serveur";

export const metadata: Metadata = { title: "Paramètres de délibération" };

/** M4 – CU13 : jeux de paramètres de délibération (SPEC.md du module regles), PARAM_GERER. */
export default function PageParametres() {
  return (
    <PageContainer>
      <PageHeader
        title="Règles et paramètres"
        description="Règles de passage d’un niveau au suivant et paramètres de délibération."
        actions={
          <Link
            href={ROUTES.nouveauJeuParametres}
            className={buttonVariants({ variant: "primary" })}
          >
            <Plus />
            Nouveau jeu de paramètres
          </Link>
        }
      />
      <Suspense fallback={null}>
        <OngletsParametres actif="parametres" />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ExigerPermission permissions={["PARAM_GERER"]}>
          <Liste />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Liste() {
  const [jeux, annees] = await Promise.all([lireJeuxParametres(), lireAnnees()]);
  const triees = [...annees].sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
  return (
    <EcranParametres
      jeux={jeux}
      annees={triees.map((a) => ({ id: a.id, code: a.code, libelle: a.code }))}
      anneeParDefaut={anneeParDefaut(triees)?.id}
    />
  );
}
