import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BrandLogo } from "@/components/ui/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { LinearBackground } from "@/components/ui/linear-background";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { GARANTIES } from "@/modules/securite/composants/panneau-promesse";

export const metadata: Metadata = { title: "Bienvenue" };

/**
 * Page d'accueil publique (couverture) : point d'entrée d'un visiteur sans session, qui arrive ici
 * depuis l'accueil (src/proxy.ts). Reprend la couverture de la bibliothèque Figma : barre
 * d'accent, nom de la plateforme, écoles clientes ; et la promesse du panneau de connexion.
 * Page statique : aucune donnée, aucune lecture de session.
 */
export default function PageBienvenue() {
  return (
    <LinearBackground className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-8">
        <BrandLogo />
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "secondary" })}>
          Se connecter
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-8 lg:px-[120px]">
        <span aria-hidden className="h-1.5 w-16 rounded-full bg-brand-blue" />
        <h1 className="mt-6 text-6xl leading-none font-semibold tracking-tight text-fg-primary sm:text-7xl">
          Délibéra
        </h1>
        <p className="mt-6 text-xl leading-7 font-semibold tracking-tight text-fg-primary">
          Des délibérations justes, rapides et traçables.
        </p>
        <p className="mt-4 max-w-2xl text-sm leading-5 text-fg-secondary">
          Plateforme de délibération des étudiants — Saint Jean Ingénieur · Saint Jean School of
          Management
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            href={ROUTES.connexion}
            className={cn(buttonVariants({ variant: "primary", size: "lg" }), "px-4")}
          >
            Accéder à mon espace
            <ArrowRight aria-hidden />
          </Link>
          <Link href={ROUTES.motDePasseOublie} className={buttonVariants({ variant: "ghost" })}>
            Mot de passe oublié ?
          </Link>
        </div>

        <ul className="mt-16 grid gap-4 sm:grid-cols-3">
          {GARANTIES.map(({ icone: Icone, texte }) => (
            <li
              key={texte}
              className="flex flex-col gap-3 rounded-(--radius-row) bg-bg-surface p-4 shadow-(--shadow-card)"
            >
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-brand-blue-soft text-brand-blue"
              >
                <Icone className="size-[18px]" />
              </span>
              <p className="text-sm leading-5 text-fg-ink">{texte}</p>
            </li>
          ))}
        </ul>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-fg-tertiary sm:px-8 lg:px-[120px]">
        Les comptes sont créés par l’administrateur de votre école · Version{" "}
        {process.env.NEXT_PUBLIC_DELIBERA_VERSION}
      </footer>
    </LinearBackground>
  );
}
