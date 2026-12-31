import type { ReactNode } from "react";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { CoquilleEtudiant } from "@/modules/portail/etudiant/composants/coquille-etudiant";
import { lireMoiEtudiant } from "@/modules/portail/etudiant/serveur";

/**
 * Espace étudiant (décision 0048 de l'API) : sa session, ses résultats publiés. La session se lit
 * dans un <Suspense> : elle dépend des cookies, donc de la requête (cacheComponents).
 */
export default function EspaceEtudiantLayout({ children }: LayoutProps<"/[locale]/etudiant">) {
  return (
    <Suspense fallback={<SqueletteCoquille />}>
      <Coquille>{children}</Coquille>
    </Suspense>
  );
}

async function Coquille({ children }: { children: ReactNode }) {
  const moi = await lireMoiEtudiant();
  return <CoquilleEtudiant moi={moi}>{children}</CoquilleEtudiant>;
}

function SqueletteCoquille() {
  return (
    <div className="flex min-h-svh flex-col bg-bg-app" aria-busy="true">
      <div className="border-b border-border-divider bg-bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-48" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl px-4 py-6">
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}
