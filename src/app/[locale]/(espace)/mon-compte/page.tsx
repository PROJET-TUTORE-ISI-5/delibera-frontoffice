import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { PageContainer } from "@/components/ui/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { EcranMonCompte } from "@/modules/securite/mon-compte/composants/ecran-mon-compte";
import { lireSessions } from "@/modules/securite/mon-compte/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("monCompte") };
}

/**
 * M1 – « Mon compte » (SPEC.md du module securite, § 3.3 bis) : ouvert depuis le menu de
 * l'utilisateur, pour tout compte connecté, sans permission particulière.
 */
export default function PageMonCompte() {
  return (
    <PageContainer>
      <Suspense fallback={<Squelette />}>
        <MonCompte />
      </Suspense>
    </PageContainer>
  );
}

async function MonCompte() {
  // Rendu à chaque requête : « aujourd’hui, 08:05 » dépend de l'heure (et les sessions changent).
  await connection();
  const [moi, sessions] = await Promise.all([lireMoi(), lireSessions()]);
  return <EcranMonCompte moi={moi} sessions={sessions} maintenant={new Date().toISOString()} />;
}

function Squelette() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-52" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40" />
          <Skeleton className="h-56" />
          <Skeleton className="h-64" />
        </div>
      </div>
    </div>
  );
}
