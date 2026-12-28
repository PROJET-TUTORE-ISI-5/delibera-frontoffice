import { KeyRound } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { EnTeteEcran, LienRetour } from "@/modules/securite/composants/elements";
import { lireEtapeEnCours } from "@/modules/securite/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("securite.titres"))("plusDAcces") };
}

/**
 * CU00 – l'application d'authentification est perdue (maquette « Double authentification – plus
 * d'accès à l'application ») : seul l'administrateur de l'école peut réinitialiser la double
 * authentification (CU12).
 */
export default function PagePlusDAcces() {
  const t = useTranslations("securite.plusDAcces");
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran
        titre={t("titre")}
        icone={<KeyRound />}
        ton="avertissement"
      >
        <p>{t("introduction")}</p>
      </EnTeteEcran>
      <Alert variant="info">
        <AlertTitle>{t("commentTitre")}</AlertTitle>
        <AlertDescription>
          <Suspense fallback={t("comment", { ecole: "", aEcole: "non" })}>
            <CommentRetrouver />
          </Suspense>
        </AlertDescription>
      </Alert>
      <Link href={ROUTES.codeConnexion} className={buttonVariants({ variant: "secondary" })}>
        {t("retourCode")}
      </Link>
      <LienRetour />
    </div>
  );
}

/** Explication avec le sigle de l'école quand l'étape en cours le donne. */
async function CommentRetrouver() {
  const [etape, t] = await Promise.all([
    lireEtapeEnCours("CODE_TOTP"),
    getTranslations("securite.plusDAcces"),
  ]);
  const ecole = etape?.titulaire?.ecole?.code ?? "";
  return t("comment", { ecole, aEcole: ecole ? "oui" : "non" });
}
