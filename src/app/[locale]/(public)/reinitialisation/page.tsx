import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import {
  EcranLienExpire,
  EcranNouveauMotDePasse,
} from "@/modules/securite/composants/ecrans-mot-de-passe";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("reinitialisation") };
}

/**
 * CU18 – Réinitialiser son mot de passe avec le lien reçu (30 min, usage unique).
 * L'API vérifie le lien à l'envoi du mot de passe (LIEN_INVALIDE) ; un mot de passe refusé laisse
 * le lien valable.
 */
export default function PageReinitialisation({
  searchParams,
}: PageProps<"/[locale]/reinitialisation">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Reinitialisation searchParams={searchParams} />
    </Suspense>
  );
}

async function Reinitialisation({
  searchParams,
}: Pick<PageProps<"/[locale]/reinitialisation">, "searchParams">) {
  const jeton = valeurParametre((await searchParams).jeton);
  if (!jeton) return <EcranLienExpire lien="reinitialisation" />;
  return <EcranNouveauMotDePasse jeton={jeton} />;
}
