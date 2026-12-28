import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES, valeurParametre } from "@/lib/routes";
import { EcranEnrolement } from "@/modules/securite/composants/ecran-enrolement";
import { LienRetour } from "@/modules/securite/composants/elements";
import { qrCodeDe } from "@/modules/securite/qr-code";
import { demarrerEnrolement, lireEtapeEnCours } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("enrolement") };
}

/**
 * CU00, CU12 – étape ENROLEMENT_TOTP : l'école exige la double authentification et le compte n'a
 * pas encore d'application. La page demande le secret à l'API (POST /auth/enrolement) à chaque
 * affichage : un rechargement donne un nouveau secret, le précédent ne vaut plus.
 */
export default function PageEnrolement({
  searchParams,
}: PageProps<"/[locale]/connexion/application">) {
  return (
    <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
      <Enrolement searchParams={searchParams} />
    </Suspense>
  );
}

async function Enrolement({
  searchParams,
}: Pick<PageProps<"/[locale]/connexion/application">, "searchParams">) {
  const [{ suite }, etape] = await Promise.all([searchParams, lireEtapeEnCours("ENROLEMENT_TOTP")]);
  if (!etape) redirect(ROUTES.connexion);

  const resultat = await demarrerEnrolement(etape.jetonEtape);
  if (resultat.etat === "expire") redirect(ROUTES.connexion);
  if (resultat.etat === "indisponible") {
    return (
      <div className="flex flex-col gap-4">
        <MessageFormulaire message={resultat.message} />
        <LienRetour />
      </div>
    );
  }
  const qrCode = await qrCodeDe(resultat.enrolement.uri);
  return (
    <EcranEnrolement
      enrolement={resultat.enrolement}
      qrCode={qrCode}
      suite={valeurParametre(suite)}
      parcours={etape.parcours}
      ecole={etape.titulaire?.ecole?.code}
    />
  );
}
