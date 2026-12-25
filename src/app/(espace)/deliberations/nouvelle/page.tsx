import type { Metadata } from "next";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FormulaireCreation } from "@/modules/deliberation/composants/formulaire-creation";
import { lireDeliberations } from "@/modules/deliberation/serveur";
import { lireAnnees, lireNiveaux } from "@/modules/referentiel/serveur";

export const metadata: Metadata = { title: "Nouvelle délibération" };

/** M7 – CU04 : création d'une délibération (PREDELIB_LANCER sur le niveau, vérifié par l'API). */
export default function PageNouvelleDeliberation() {
  return (
    <PageContainer>
      <PageHeader
        title="Nouvelle délibération"
        description="Choisissez l’année ouverte et le niveau. Chaque lancement de la pré-délibération reprend les paramètres et les règles actifs ; ils sont figés à l’ouverture de la séance."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full max-w-xl" />}>
        <ExigerPermission permissions={["PREDELIB_LANCER"]}>
          <Contenu />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Contenu() {
  const [annees, niveaux, deliberations] = await Promise.all([
    lireAnnees(),
    lireNiveaux(),
    lireDeliberations(),
  ]);
  return (
    <FormulaireCreation
      annees={annees
        .filter((a) => a.statut === "OUVERTE")
        .map((a) => ({ id: a.id, libelle: a.code }))}
      niveaux={niveaux.map((n) => ({ id: n.id, libelle: `${n.code} · ${n.libelle}` }))}
      existantes={deliberations.map((d) => `${d.anneeId}-${d.niveauId}`)}
    />
  );
}
