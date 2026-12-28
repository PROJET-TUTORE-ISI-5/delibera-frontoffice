import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { ListeDeliberations } from "@/modules/deliberation/composants/liste-deliberations";
import { lireDeliberations } from "@/modules/deliberation/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("deliberation.pages"))("titres.deliberations") };
}

/** M7 – CU04 : délibérations visibles (périmètre et jurys de l'utilisateur, filtrés par l'API). */
export default function PageDeliberations() {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ExigerPermission
          permissions={["DOSSIER_CONSULTER", "PREDELIB_LANCER", "JURY_CONSTITUER"]}
          jury
        >
          <Contenu />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu() {
  const t = await getTranslations("deliberation.pages");
  const [moi, deliberations] = await Promise.all([lireMoi(), lireDeliberations()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("titres.deliberations")}
        description={t("descListe")}
        actions={
          aUneDesPermissions(moi, ["PREDELIB_LANCER"]) ? (
            <Link href={ROUTES.nouvelleDeliberation} className={buttonVariants()}>
              <Plus />
              {t("titres.nouvelle")}
            </Link>
          ) : undefined
        }
      />
      <ListeDeliberations
        deliberations={deliberations}
        jurys={moi.jurys}
        fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      />
    </div>
  );
}
