import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { anneeParDefaut } from "@/modules/referentiel/libelles";
import { lireAnnees, lireCycles, lireNiveaux } from "@/modules/referentiel/serveur";
import { EditeurParametres } from "@/modules/regles/composants/editeur-parametres";
import { SqueletteEditeur } from "@/modules/regles/composants/squelette-editeur";
import { lireJeuxParametres } from "@/modules/regles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("regles.pages"))("titres.nouveauJeu") };
}

/** M4 – CU13 : créer un jeu de paramètres de délibération, réservé à PARAM_GERER. */
export default function PageNouveauJeu() {
  return (
    <PageContainer>
      <Suspense fallback={<SqueletteEditeur />}>
        <ExigerPermission permissions={["PARAM_GERER"]}>
          <Editeur />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Editeur() {
  const [jeux, annees, cycles, niveaux] = await Promise.all([
    lireJeuxParametres(),
    lireAnnees(),
    lireCycles(),
    lireNiveaux(),
  ]);
  return (
    <EditeurParametres
      jeux={jeux}
      annees={annees}
      anneeParDefaut={anneeParDefaut(annees)?.id}
      cycles={cycles}
      niveaux={niveaux}
    />
  );
}
