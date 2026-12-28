import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { valeurParametre } from "@/lib/routes";

import { FinGoogle } from "./fin-google";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("google") };
}

/** CU00 – dernière étape de la connexion avec Google (fenêtre séparée). */
export default function PageFinGoogle({
  searchParams,
}: PageProps<"/[locale]/connexion/google/termine">) {
  return (
    <Suspense fallback={null}>
      {searchParams.then(({ vers }) => (
        <FinGoogle vers={valeurParametre(vers)} />
      ))}
    </Suspense>
  );
}
