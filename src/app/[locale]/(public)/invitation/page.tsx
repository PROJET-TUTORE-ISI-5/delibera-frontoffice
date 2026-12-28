import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import {
  EcranInvitationInvalide,
  ReponseInvitation,
} from "@/modules/securite/composants/reponse-invitation";
import { lireInvitation } from "@/modules/securite/invitation-serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("invitation") };
}

/**
 * Décision 0044 de l'API : une école invite un compte d'une autre école (lien de 7 jours reçu
 * par e-mail). La page se lit avec ou sans session : le jeton suffit.
 */
export default function PageInvitation({ searchParams }: PageProps<"/[locale]/invitation">) {
  return (
    <Suspense fallback={<Skeleton className="h-[22rem] w-full" />}>
      <Invitation searchParams={searchParams} />
    </Suspense>
  );
}

async function Invitation({
  searchParams,
}: Pick<PageProps<"/[locale]/invitation">, "searchParams">) {
  const jeton = valeurParametre((await searchParams).jeton);
  const contexte = jeton ? await lireInvitation(jeton) : undefined;
  if (!jeton || !contexte) return <EcranInvitationInvalide />;
  return <ReponseInvitation jeton={jeton} contexte={contexte} />;
}
