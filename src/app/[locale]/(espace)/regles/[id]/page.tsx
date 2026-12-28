import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { aUneDesPermissions } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import {
  lireCatalogue,
  lireFilieres,
  lireNiveaux,
  lireSpecialites,
} from "@/modules/referentiel/serveur";
import { EditeurRegle } from "@/modules/regles/composants/editeur-regle";
import { SqueletteEditeur } from "@/modules/regles/composants/squelette-editeur";
import { lireRegles } from "@/modules/regles/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Règle de passage" };

/**
 * M4 – CU02 : une version d'une règle de passage. Un brouillon se reprend, une règle active donne
 * une nouvelle version, une version archivée se lit (REGLE_GERER ; lecture avec DOSSIER_CONSULTER).
 */
export default function PageRegle({ params }: PageProps<"/[locale]/regles/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<SqueletteEditeur />}>
        <ExigerPermission permissions={["REGLE_GERER", "DOSSIER_CONSULTER"]}>
          <Editeur params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Editeur({ params }: Pick<PageProps<"/[locale]/regles/[id]">, "params">) {
  const { id } = await params;
  const [moi, regles, niveaux, filieres, specialites, ues] = await Promise.all([
    lireMoi(),
    lireRegles(),
    lireNiveaux(),
    lireFilieres(),
    lireSpecialites(),
    lireCatalogue("ues"),
  ]);
  const regle = /^\d{1,15}$/.test(id) ? regles.find((r) => r.id === Number(id)) : undefined;
  if (!regle) {
    return (
      <EmptyState
        icon={<SearchX />}
        title="Règle introuvable"
        description="Cette règle de passage n’existe pas ou plus."
        action={
          <Link href={ROUTES.regles} className={buttonVariants({ variant: "secondary" })}>
            Retour aux règles
          </Link>
        }
      />
    );
  }
  return (
    <EditeurRegle
      // Une autre version remonte l'éditeur : son formulaire repart de cette version.
      key={regle.id}
      regle={regle}
      regles={regles}
      niveaux={niveaux}
      filieres={filieres}
      specialites={specialites}
      ues={ues}
      peutGerer={aUneDesPermissions(moi, ["REGLE_GERER"])}
    />
  );
}
