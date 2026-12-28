import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ROUTES } from "@/lib/routes";
import { lireAnnees, lireCycles, lireNiveaux } from "@/modules/referentiel/serveur";
import { EditeurParametres } from "@/modules/regles/composants/editeur-parametres";
import { SqueletteEditeur } from "@/modules/regles/composants/squelette-editeur";
import { lireJeuxParametres } from "@/modules/regles/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("regles.pages"))("titres.jeu") };
}

/**
 * M4 – CU13 : une version d'un jeu de paramètres. Un brouillon ou un jeu non figé se modifie ; un
 * jeu figé par une délibération donne une nouvelle version ; une version remplacée se lit.
 */
export default function PageJeuParametres({ params }: PageProps<"/[locale]/parametres/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<SqueletteEditeur />}>
        <ExigerPermission permissions={["PARAM_GERER"]}>
          <Editeur params={params} />
        </ExigerPermission>
      </Suspense>
    </PageContainer>
  );
}

async function Editeur({ params }: Pick<PageProps<"/[locale]/parametres/[id]">, "params">) {
  const { id } = await params;
  const [jeux, annees, cycles, niveaux] = await Promise.all([
    lireJeuxParametres(),
    lireAnnees(),
    lireCycles(),
    lireNiveaux(),
  ]);
  const jeu = /^\d{1,15}$/.test(id) ? jeux.find((j) => j.id === Number(id)) : undefined;
  if (!jeu) {
    const t = await getTranslations("regles.pages");
    return (
      <EmptyState
        icon={<SearchX />}
        title={t("jeuIntrouvable")}
        description={t("jeuIntrouvableDetail")}
        action={
          <Link href={ROUTES.parametres} className={buttonVariants({ variant: "secondary" })}>
            {t("retourParametres")}
          </Link>
        }
      />
    );
  }
  return (
    <EditeurParametres
      key={jeu.id}
      jeu={jeu}
      jeux={jeux}
      annees={annees}
      cycles={cycles}
      niveaux={niveaux}
    />
  );
}
