import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/lib/config";
import { ChoixEcole } from "@/modules/securite/composants/choix-ecole";
import { lireMoi } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("adresseEcole"))("titre") };
}

/** Adresse générale (décision 0053 de l'API) : un compte de plusieurs écoles choisit où travailler. */
export default function PageChoixEcole() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Choix />
    </Suspense>
  );
}

async function Choix() {
  const moi = await lireMoi();
  const ecoles = [...(moi.ecole ? [{ ...moi.ecole, active: true }] : []), ...moi.autresEcoles];
  return <ChoixEcole ecoles={ecoles} basePath={config.basePath} />;
}
