import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { valeurParametre } from "@/lib/routes";
import { ListeAcces } from "@/modules/securite/composants/liste-acces";
import { EnTeteEcran } from "@/modules/securite/composants/elements";
import { etapesPremiereConnexion } from "@/modules/securite/premiere-connexion";
import { lireMoi } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Vos accès" };

/**
 * CU12 – dernière étape de la première connexion (maquettes « Première connexion – vos accès ») :
 * les rôles attribués par l'administrateur, lus dans /moi. `?etapes=2|3` rappelle le parcours.
 */
export default function PageVosAcces({ searchParams }: PageProps<"/[locale]/mon-compte/acces">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<Skeleton className="h-12 w-full" />}>
        {searchParams.then(({ etapes }) => {
          const nombre = valeurParametre(etapes);
          if (nombre !== "2" && nombre !== "3") return null;
          const liste = etapesPremiereConnexion(nombre === "3");
          return (
            <Stepper
              steps={liste}
              current={liste.length - 1}
              aria-label="Étapes de la première connexion"
            />
          );
        })}
      </Suspense>
      <EnTeteEcran titre="Vos accès">
        <p>
          Votre administrateur vous a attribué ces rôles. Ils déterminent ce que vous voyez dans
          Délibéra.
        </p>
      </EnTeteEcran>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <Acces />
      </Suspense>
    </div>
  );
}

async function Acces() {
  const moi = await lireMoi();
  return <ListeAcces affectations={moi.affectations} fuseau={moi.ecole?.fuseauHoraire} />;
}
