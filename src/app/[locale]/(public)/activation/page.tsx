import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { EcranLienExpire } from "@/modules/securite/composants/ecrans-mot-de-passe";
import { ParcoursActivation } from "@/modules/securite/composants/parcours-activation";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("activation") };
}

/**
 * CU12 – première connexion : activation d'un compte créé par l'administrateur (lien de 72 h).
 * L'API vérifie le lien à l'envoi du mot de passe (LIEN_INVALIDE) : sans jeton, l'écran du lien
 * expiré s'affiche tout de suite.
 */
export default function PageActivation({ searchParams }: PageProps<"/[locale]/activation">) {
  return (
    <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
      <Activation searchParams={searchParams} />
    </Suspense>
  );
}

async function Activation({
  searchParams,
}: Pick<PageProps<"/[locale]/activation">, "searchParams">) {
  const jeton = valeurParametre((await searchParams).jeton);
  if (!jeton) return <EcranLienExpire lien="activation" />;
  return <ParcoursActivation jeton={jeton} />;
}
