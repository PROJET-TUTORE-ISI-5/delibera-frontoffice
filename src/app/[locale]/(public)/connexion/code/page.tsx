import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES, valeurParametre } from "@/lib/routes";
import { EcranCode } from "@/modules/securite/composants/ecran-code";
import { lireEtapeEnCours } from "@/modules/securite/serveur";
import { ETAPES_CODE } from "@/modules/securite/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("code") };
}

/**
 * CU00 – second facteur : code de l'application d'authentification (TOTP, RFC 6238) ou, pour un
 * compte sans application, code reçu par e-mail (décision 0038 de l'API).
 */
export default function PageCode({ searchParams }: PageProps<"/[locale]/connexion/code">) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <Code searchParams={searchParams} />
    </Suspense>
  );
}

async function Code({ searchParams }: Pick<PageProps<"/[locale]/connexion/code">, "searchParams">) {
  const [{ suite }, etape] = await Promise.all([searchParams, lireEtapeEnCours(ETAPES_CODE)]);
  // Pas d'étape de code en cours (lien direct, étape expirée) : retour à la connexion.
  if (!etape) redirect(ROUTES.connexion);
  return (
    <EcranCode
      suite={valeurParametre(suite)}
      titulaire={etape.titulaire}
      parEmail={etape.etape === "CODE_EMAIL"}
    />
  );
}
