import type { Metadata } from "next";
import { Suspense } from "react";

import { valeurParametre } from "@/lib/routes";

import { FinGoogle } from "./fin-google";

export const metadata: Metadata = { title: "Connexion avec Google" };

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
