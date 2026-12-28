import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { EcranRoles } from "@/modules/securite/roles/composants/ecran-roles";
import { lirePermissions, lireRoles } from "@/modules/securite/roles/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("roles") };
}

/** M1 – CU16 : rôles prédéfinis (lecture seule, duplicables) et personnalisés de l'école. */
export default function PageRoles({ searchParams }: PageProps<"/[locale]/roles">) {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <ExigerPermission permissions={["ROLE_GERER"]}>
          <Roles searchParams={searchParams} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Roles({ searchParams }: Pick<PageProps<"/[locale]/roles">, "searchParams">) {
  const { role } = await searchParams;
  const [moi, roles, permissions] = await Promise.all([lireMoi(), lireRoles(), lirePermissions()]);
  return (
    <EcranRoles
      roles={roles}
      permissions={permissions}
      roleInitial={valeurParametre(role) || undefined}
      codeEcole={moi.ecole?.code}
    />
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <Skeleton className="h-[32rem] w-full" />
      </div>
    </div>
  );
}
