import { getTranslations } from "next-intl/server";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { config } from "@/lib/config";
import { adresseGenerale } from "@/lib/session/ecole-hote";
import { adresseCourante } from "@/lib/session/serveur";
import { cn } from "@/lib/utils";

import { lireVitrine, urlLogoVitrine } from "../vitrine";

/**
 * En tête des pages de connexion, sur l'adresse d'une école (décision 0053 de l'API) : son logo et
 * son nom. Pour une adresse sans école active, un message et le lien vers l'adresse générale
 * remplacent le formulaire. `null` à l'adresse générale : rien à montrer.
 */
export async function BandeauVitrine({ children }: { children: React.ReactNode }) {
  const adresse = await adresseCourante();
  if (!adresse.codeEcole) return children;
  const vitrine = await lireVitrine(adresse.codeEcole);
  const t = await getTranslations("adresseEcole");
  if (vitrine === null) {
    return (
      <Alert variant="danger">
        <AlertTitle>{t("inconnue")}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>{t("inconnueAide")}</p>
          <a
            href={adresseGenerale(adresse.protocole, config.domaine, config.basePath)}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            {t("adresseGenerale")}
          </a>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {vitrine ? (
        <div className="flex items-center gap-3" data-testid="vitrine-ecole">
          {vitrine.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo servi par le relais, sans session
            <img
              src={urlLogoVitrine(vitrine.code)}
              alt={t("logo", { ecole: vitrine.nom })}
              className="h-12 w-auto max-w-36 shrink-0 rounded-(--radius-row) bg-white object-contain"
            />
          ) : (
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-(--radius-row) bg-brand-blue text-xs font-semibold text-white"
              aria-hidden
            >
              {vitrine.sigle.slice(0, 4)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-fg-primary">{vitrine.nom}</p>
            <p className="text-sm text-fg-tertiary">{vitrine.sigle}</p>
          </div>
        </div>
      ) : null}
      {children}
    </div>
  );
}
