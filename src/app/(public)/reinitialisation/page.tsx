import type { Metadata } from "next";
import { Suspense } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { LienRetour } from "@/modules/securite/composants/elements";
import {
  EcranLienExpire,
  EcranNouveauMotDePasse,
} from "@/modules/securite/composants/ecrans-mot-de-passe";
import { lireContexteReinitialisation } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

/** CU18 – Réinitialiser son mot de passe avec le lien reçu (30 min, usage unique). */
export default function PageReinitialisation({ searchParams }: PageProps<"/reinitialisation">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Reinitialisation searchParams={searchParams} />
    </Suspense>
  );
}

async function Reinitialisation({
  searchParams,
}: Pick<PageProps<"/reinitialisation">, "searchParams">) {
  const jeton = valeurParametre((await searchParams).jeton);
  const lien = await lireContexteReinitialisation(jeton);
  if (lien.etat === "expire") return <EcranLienExpire lien="reinitialisation" />;
  if (lien.etat === "indisponible") {
    return (
      <div className="flex flex-col gap-4">
        <MessageFormulaire message={lien.message} />
        <LienRetour />
      </div>
    );
  }
  return <EcranNouveauMotDePasse jeton={jeton} email={lien.contexte.email} />;
}
