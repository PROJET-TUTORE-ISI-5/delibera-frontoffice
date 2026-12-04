import type { Metadata } from "next";
import { Suspense } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { Skeleton } from "@/components/ui/skeleton";
import { valeurParametre } from "@/lib/routes";
import { LienRetour } from "@/modules/securite/composants/elements";
import { EcranLienExpire } from "@/modules/securite/composants/ecrans-mot-de-passe";
import { ParcoursActivation } from "@/modules/securite/composants/parcours-activation";
import { lireContexteActivation } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Première connexion" };

/** CU12 – première connexion : activation d'un compte créé par l'administrateur (lien de 72 h). */
export default function PageActivation({ searchParams }: PageProps<"/activation">) {
  return (
    <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
      <Activation searchParams={searchParams} />
    </Suspense>
  );
}

async function Activation({ searchParams }: Pick<PageProps<"/activation">, "searchParams">) {
  const jeton = valeurParametre((await searchParams).jeton);
  const lien = await lireContexteActivation(jeton);
  if (lien.etat === "expire") return <EcranLienExpire lien="activation" />;
  if (lien.etat === "indisponible") {
    return (
      <div className="flex flex-col gap-4">
        <MessageFormulaire message={lien.message} />
        <LienRetour />
      </div>
    );
  }
  return <ParcoursActivation jeton={jeton} contexte={lien.contexte} />;
}
