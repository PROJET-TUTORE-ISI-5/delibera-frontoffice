"use client";

import { Smartphone } from "lucide-react";
import { useSyncExternalStore } from "react";

import { buttonVariants } from "@/components/ui/button";

/** Navigateur d'un téléphone ou d'une tablette (Android, iPhone, iPad). */
export function estTelephone(agent: string): boolean {
  return /Android|iPhone|iPad|iPod/i.test(agent);
}

/** Lien qui ouvre l'écran « Nouveau mot de passe » de l'application mobile (schéma delibera://). */
export function lienApplication(jeton: string): string {
  return `delibera://reinitialisation?jeton=${encodeURIComponent(jeton)}`;
}

const sAbonner = () => () => {};

/**
 * Page relais du lien de réinitialisation (décision 0037 de l'API) : sur téléphone, propose
 * d'ouvrir l'application Délibéra ; le formulaire web reste disponible dessous. Rien sur
 * ordinateur, ni au rendu serveur.
 */
export function OuvrirDansApplication({ jeton }: { jeton: string }) {
  const telephone = useSyncExternalStore(
    sAbonner,
    () => estTelephone(navigator.userAgent),
    () => false,
  );
  if (!telephone) return null;
  return (
    <div className="flex flex-col gap-3 rounded-(--radius-row) border border-border-subtle bg-bg-surface p-4 shadow-(--shadow-card)">
      <div className="flex items-start gap-3">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-brand-blue" aria-hidden />
        <p className="text-sm text-fg-secondary">
          L’application Délibéra est installée sur ce téléphone ? Choisissez votre nouveau mot de
          passe dans l’application, ou continuez ci-dessous.
        </p>
      </div>
      <a href={lienApplication(jeton)} className={buttonVariants({ variant: "secondary" })}>
        Ouvrir dans l’application
      </a>
    </div>
  );
}
