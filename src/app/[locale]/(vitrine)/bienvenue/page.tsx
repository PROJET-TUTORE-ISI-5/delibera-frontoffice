import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ChoixLangue } from "@/components/langue/choix-langue";
import { BrandLogo } from "@/components/ui/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { LinearBackground } from "@/components/ui/linear-background";
import { ROUTES } from "@/lib/routes";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("vitrine"))("titre") };
}

/**
 * Page d'accueil publique (couverture) : point d'entrée d'un visiteur sans session, qui arrive ici
 * depuis l'accueil (src/proxy.ts). Reprend la couverture de la bibliothèque Figma : barre
 * d'accent, nom de la plateforme, écoles clientes ; « Se connecter » dans l'en-tête.
 * Page statique : aucune donnée, aucune lecture de session.
 */
export default function PageBienvenue() {
  const t = useTranslations("vitrine");
  return (
    <LinearBackground className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-8">
        <BrandLogo />
        <div className="flex items-center gap-3">
          <ChoixLangue className="w-32" />
          <Link href={ROUTES.connexion} className={buttonVariants({ variant: "secondary" })}>
            {t("seConnecter")}
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-8 lg:px-[120px]">
        <span aria-hidden className="h-1.5 w-16 rounded-full bg-brand-blue" />
        <h1 className="mt-6 text-6xl leading-none font-semibold tracking-tight text-fg-primary sm:text-7xl">
          Délibéra
        </h1>
        <p className="mt-6 text-xl leading-7 font-semibold tracking-tight text-fg-primary">
          {t("accroche")}
        </p>
        <p className="mt-4 max-w-2xl text-sm leading-5 text-fg-secondary">
          {t("description")}
        </p>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-fg-tertiary sm:px-8 lg:px-[120px]">
        {t("pied", { version: process.env.NEXT_PUBLIC_DELIBERA_VERSION ?? "dev" })}
      </footer>
    </LinearBackground>
  );
}
