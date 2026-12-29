import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ExigerPermission } from "@/components/espace/acces";
import { PageContainer } from "@/components/ui/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { EcranAccesEtudiants } from "@/modules/portail/composants/ecran-acces-etudiants";
import { lireAccesEtudiants } from "@/modules/portail/serveur";
import { lireAnnees, lireNiveaux } from "@/modules/referentiel/serveur";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("commun.pages"))("accesEtudiants") };
}

/**
 * Portail étudiant (décision 0048 de l'API) : le gestionnaire émet les codes d'activation des
 * inscrits d'un niveau (ETUDIANT_ACCES_GERER).
 */
export default async function PageAccesEtudiants({
  searchParams,
}: PageProps<"/[locale]/acces-etudiants">) {
  const t = await getTranslations("commun.pages");
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader title={t("accesEtudiants")} description={t("accesEtudiantsDetail")} />
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <ExigerPermission permissions={["ETUDIANT_ACCES_GERER"]}>
            <Contenu searchParams={searchParams} />
          </ExigerPermission>
        </Suspense>
      </div>
    </PageContainer>
  );
}

const entier = (v: string | string[] | undefined) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

async function Contenu({
  searchParams,
}: Pick<PageProps<"/[locale]/acces-etudiants">, "searchParams">) {
  const recherche = await searchParams;
  const [annees, niveaux, moi] = await Promise.all([lireAnnees(), lireNiveaux(), lireMoi()]);
  const anneeId = entier(recherche.anneeId) ?? annees[0]?.id;
  const niveauId = entier(recherche.niveauId) ?? niveaux[0]?.id;
  const acces = anneeId && niveauId ? await lireAccesEtudiants(anneeId, niveauId) : null;
  return (
    <EcranAccesEtudiants
      annees={annees.map((a) => ({ id: a.id, code: a.code }))}
      niveaux={niveaux.map((n) => ({ id: n.id, code: n.code, libelle: n.libelle }))}
      anneeId={anneeId}
      niveauId={niveauId}
      acces={acces}
      fuseau={moi.ecole?.fuseauHoraire ?? FUSEAU_PAR_DEFAUT}
    />
  );
}
