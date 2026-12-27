import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { EcranConnexion } from "@/modules/securite/composants/ecran-connexion";
import { lireIssueGoogle } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Connexion" };

/** CU00 – S'authentifier (e-mail et mot de passe, ou compte Google rattaché). */
export default function PageConnexion({ searchParams }: PageProps<"/[locale]/connexion">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Connexion searchParams={searchParams} />
    </Suspense>
  );
}

async function Connexion({ searchParams }: Pick<PageProps<"/[locale]/connexion">, "searchParams">) {
  const [{ suite }, issueGoogle] = await Promise.all([searchParams, lireIssueGoogle()]);
  return <EcranConnexion suite={valeurParametre(suite)} issueGoogle={issueGoogle} />;
}
