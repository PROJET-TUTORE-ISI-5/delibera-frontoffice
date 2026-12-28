import { Lock } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ChoixLangue } from "@/components/langue/choix-langue";
import { BrandLogo } from "@/components/ui/brand-logo";
import { LinearBackground } from "@/components/ui/linear-background";
import { ROUTES } from "@/lib/routes";

import { PanneauPromesse } from "./panneau-promesse";

/**
 * Mise en page commune des écrans d'authentification (maquettes « Écrans – Authentification ») :
 * volet de gauche (logo, formulaire centré sur 384 px, mention de sécurité) et panneau bleu à
 * droite, masqué sur mobile et tablette (maquettes « Connexion – mobile »).
 */
export function CadreAuthentification({ children }: { children: ReactNode }) {
  const t = useTranslations("authentification");
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <LinearBackground className="flex min-h-svh flex-col px-4 py-6 sm:px-14">
        <header>
          <Link
            href={ROUTES.bienvenue}
            aria-label={t("pageAccueil")}
            className="inline-flex rounded-md outline-none focus-visible:shadow-(--shadow-focus)"
          >
            <BrandLogo />
          </Link>
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-96">{children}</div>
        </main>
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-fg-tertiary">
          <span className="flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden />
            <span className="sm:hidden">{t("piedCourt")}</span>
            <span className="hidden sm:inline">{t("pied")}</span>
          </span>
          <ChoixLangue className="w-32" />
        </footer>
      </LinearBackground>
      <PanneauPromesse className="hidden lg:flex" />
    </div>
  );
}
