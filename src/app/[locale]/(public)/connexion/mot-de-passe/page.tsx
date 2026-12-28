import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES, valeurParametre } from "@/lib/routes";
import { EcranChangementImpose } from "@/modules/securite/composants/ecran-changement-impose";
import { lireEtapeEnCours } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("impose") };
}

/**
 * CU00 – étape CHANGEMENT_MOT_DE_PASSE : mot de passe provisoire à remplacer avant l'ouverture de
 * la session (compte créé avec un mot de passe provisoire, ou réinitialisé par l'administrateur).
 */
export default function PageChangerMotDePasse({
  searchParams,
}: PageProps<"/[locale]/connexion/mot-de-passe">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChangementImpose searchParams={searchParams} />
    </Suspense>
  );
}

async function ChangementImpose({
  searchParams,
}: Pick<PageProps<"/[locale]/connexion/mot-de-passe">, "searchParams">) {
  const [{ suite }, etape] = await Promise.all([
    searchParams,
    lireEtapeEnCours("CHANGEMENT_MOT_DE_PASSE"),
  ]);
  // Pas d'étape en cours (lien direct, étape expirée) : retour à la connexion.
  if (!etape) redirect(ROUTES.connexion);
  return <EcranChangementImpose suite={valeurParametre(suite)} titulaire={etape.titulaire} />;
}
