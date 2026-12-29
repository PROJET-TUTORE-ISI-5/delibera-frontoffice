"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ChoixLangue } from "@/components/langue/choix-langue";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { deconnecterEtudiant } from "../actions";
import type { MoiEtudiant } from "../types";

const ONGLETS = [
  { href: ROUTES.etudiant, cle: "resultats" },
  { href: ROUTES.dettesEtudiant, cle: "dettes" },
  { href: ROUTES.reclamationsEtudiant, cle: "reclamations" },
] as const;

/** En-tête et onglets de l'espace étudiant. */
export function CoquilleEtudiant({ moi, children }: { moi: MoiEtudiant; children: ReactNode }) {
  const t = useTranslations("portail.etudiant.coquille");
  const chemin = usePathname();
  return (
    <div className="flex min-h-svh flex-col bg-bg-app">
      <header className="border-b border-border-divider bg-bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="text-sm text-fg-secondary">{moi.ecole.sigle ?? moi.ecole.nom}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-right text-sm">
              <span className="block font-medium">
                {moi.prenom} {moi.nom}
              </span>
              <span className="block text-fg-secondary tabular-nums">{moi.matricule}</span>
            </span>
            <form action={deconnecterEtudiant}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOut />
                {t("deconnexion")}
              </Button>
            </form>
          </div>
        </div>
        <nav aria-label={t("navigation")} className="mx-auto flex max-w-5xl gap-1 px-4">
          {ONGLETS.map((o) => {
            const actif = chemin.endsWith(o.href);
            return (
              <Link
                key={o.href}
                href={o.href}
                aria-current={actif ? "page" : undefined}
                className={cn(
                  "border-b-2 px-3 py-2 text-sm font-medium",
                  actif
                    ? "border-fg-brand text-fg-primary"
                    : "border-transparent text-fg-secondary hover:text-fg-primary",
                )}
              >
                {t(o.cle)}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      <footer className="mx-auto flex w-full max-w-5xl justify-end px-4 pb-6">
        <ChoixLangue className="w-32" />
      </footer>
    </div>
  );
}
