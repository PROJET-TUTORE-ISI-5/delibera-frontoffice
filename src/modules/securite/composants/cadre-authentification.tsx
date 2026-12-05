import { Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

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
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <LinearBackground className="flex min-h-svh flex-col px-4 py-6 sm:px-14">
        <header>
          <Link
            href={ROUTES.bienvenue}
            aria-label="Délibéra, page d'accueil"
            className="inline-flex rounded-md outline-none focus-visible:shadow-(--shadow-focus)"
          >
            <BrandLogo />
          </Link>
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-96">{children}</div>
        </main>
        <footer className="flex items-center justify-center gap-1.5 text-xs text-fg-tertiary">
          <Lock className="size-3.5" aria-hidden />
          <span>
            Connexion sécurisée · <span className="hidden sm:inline">chaque connexion est </span>
            journalisée
          </span>
        </footer>
      </LinearBackground>
      <PanneauPromesse className="hidden lg:flex" />
    </div>
  );
}
