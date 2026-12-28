import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { EcranJournal } from "@/modules/audit/composants/ecran-journal";
import { lireEtat } from "@/modules/audit/filtres";
import { lireActions, lireEntree, lireJournal } from "@/modules/audit/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("audit") };
}

/**
 * M9 – CU11 : journal d'audit en lecture seule (SPEC.md du module audit) : celui de l'école, ou celui
 * de la plateforme pour son administrateur (entrées sans école).
 */
export default function PageAudit({ searchParams }: PageProps<"/[locale]/audit">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["AUDIT_CONSULTER"]}>
          <Journal searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Journal({ searchParams }: Pick<PageProps<"/[locale]/audit">, "searchParams">) {
  const etat = lireEtat(await searchParams);
  const [moi, resultat, actions, detail] = await Promise.all([
    lireMoi(),
    lireJournal(etat.filtres, etat.page),
    lireActions(),
    etat.entree !== undefined ? lireEntree(etat.entree) : Promise.resolve(undefined),
  ]);
  return (
    <EcranJournal
      etat={etat}
      resultat={resultat}
      actions={actions}
      detail={detail}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
      plateforme={!moi.ecole}
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
