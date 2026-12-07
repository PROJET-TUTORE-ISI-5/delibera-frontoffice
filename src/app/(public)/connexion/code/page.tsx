import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES, valeurParametre } from "@/lib/routes";
import { EcranCode } from "@/modules/securite/composants/ecran-code";
import { lireEtapeEnCours } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Vérification en deux étapes" };

/** CU00 – double authentification exigée par l'école (code TOTP, RFC 6238). */
export default function PageCode({ searchParams }: PageProps<"/connexion/code">) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <Code searchParams={searchParams} />
    </Suspense>
  );
}

async function Code({ searchParams }: Pick<PageProps<"/connexion/code">, "searchParams">) {
  const [{ suite }, etape] = await Promise.all([searchParams, lireEtapeEnCours("CODE_TOTP")]);
  // Pas d'étape de code en cours (lien direct, étape expirée) : retour à la connexion.
  if (!etape) redirect(ROUTES.connexion);
  return <EcranCode suite={valeurParametre(suite)} titulaire={etape.titulaire} />;
}
