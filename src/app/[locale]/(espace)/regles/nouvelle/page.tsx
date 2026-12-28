import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import {
  lireCatalogue,
  lireFilieres,
  lireNiveaux,
  lireSpecialites,
} from "@/modules/referentiel/serveur";
import { EditeurRegle } from "@/modules/regles/composants/editeur-regle";
import { SqueletteEditeur } from "@/modules/regles/composants/squelette-editeur";
import { lireRegles } from "@/modules/regles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("regles.pages"))("titres.nouvelleRegle") };
}

/** M4 – CU02 : saisir une nouvelle règle de passage (maquette 4), réservé à REGLE_GERER. */
export default function PageNouvelleRegle() {
  return (
    <PageContainer>
      <Suspense fallback={<SqueletteEditeur />}>
        <ExigerPermission permissions={["REGLE_GERER"]}>
          <Editeur />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Editeur() {
  const [regles, niveaux, filieres, specialites, ues] = await Promise.all([
    lireRegles(),
    lireNiveaux(),
    lireFilieres(),
    lireSpecialites(),
    lireCatalogue("ues"),
  ]);
  return (
    <EditeurRegle
      regles={regles}
      niveaux={niveaux}
      filieres={filieres}
      specialites={specialites}
      ues={ues}
      peutGerer
    />
  );
}
