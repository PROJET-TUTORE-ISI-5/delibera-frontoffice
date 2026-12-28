import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { OngletsParametres } from "@/components/espace/onglets-parametres";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { EcranRegles } from "@/modules/regles/composants/ecran-regles";
import { lireRegles } from "@/modules/regles/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("regles.pages"))("titres.regles") };
}

/**
 * M4 – CU02 : règles de passage (SPEC.md du module regles). Gestion avec REGLE_GERER ; lecture
 * aussi avec DOSSIER_CONSULTER.
 */
export default function PageRegles() {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <Contenu />
      </Suspense>
    </PageContainer>
  );
}

async function Contenu() {
  const moi = await lireMoi();
  const peutGerer = aUneDesPermissions(moi, ["REGLE_GERER"]);
  const t = await getTranslations("regles.pages");
  return (
    <>
      <PageHeader
        title={t("reglesEtParametres")}
        description={t("description")}
        actions={
          peutGerer ? (
            <Link href={ROUTES.nouvelleRegle} className={buttonVariants({ variant: "primary" })}>
              <Plus />
              {t("nouvelleRegle")}
            </Link>
          ) : null
        }
      />
      <OngletsParametres actif="regles" />
      <ExigerPermission permissions={["REGLE_GERER", "DOSSIER_CONSULTER"]}>
        <Liste peutGerer={peutGerer} />
      </ExigerPermission>
    </>
  );
}

/** Lue seulement après le contrôle de permission : l'API refuserait la lecture (403). */
async function Liste({ peutGerer }: { peutGerer: boolean }) {
  return <EcranRegles regles={await lireRegles()} peutGerer={peutGerer} />;
}

function Squelette() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-10 w-96" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}
