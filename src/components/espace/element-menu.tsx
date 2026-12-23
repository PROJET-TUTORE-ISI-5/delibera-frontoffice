"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useSyncExternalStore } from "react";

import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Où le menu est affiché : la barre latérale (réduite à ses icônes de 1 024 à 1 279 px) ou le
 * tiroir « Menu » (sous 1 024 px), qui garde toujours ses libellés.
 */
export type ModeMenu = "barre" | "tiroir";

const ContexteMenu = createContext<ModeMenu>("barre");

export function FournisseurModeMenu({
  mode,
  children,
}: {
  mode: ModeMenu;
  children: React.ReactNode;
}) {
  return <ContexteMenu value={mode}>{children}</ContexteMenu>;
}

/** Même plage que la variante CSS `barre-reduite` (globals.css). */
const PLAGE_REDUITE = "(min-width: 64rem) and (max-width: 79.98rem)";

function abonner(rappel: () => void) {
  const requete = window.matchMedia(PLAGE_REDUITE);
  requete.addEventListener("change", rappel);
  return () => requete.removeEventListener("change", rappel);
}

/** Vrai quand la barre latérale n'affiche que ses icônes : les infobulles donnent alors les noms. */
export function useBarreReduite(): boolean {
  const mode = useContext(ContexteMenu);
  const reduite = useSyncExternalStore(
    abonner,
    () => window.matchMedia(PLAGE_REDUITE).matches,
    () => false,
  );
  return mode === "barre" && reduite;
}

/** Infobulle à droite de l'élément, seulement quand la barre est réduite. */
export function AvecInfobulle({
  texte,
  children,
}: {
  texte: string;
  children: React.ReactElement;
}) {
  const reduite = useBarreReduite();
  if (!reduite) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{texte}</TooltipContent>
    </Tooltip>
  );
}

/** Groupe du menu : libellé masqué et séparateur entre les groupes quand la barre est réduite. */
export const CLASSE_GROUPE_MENU =
  "barre-reduite:items-center barre-reduite:[&>p]:hidden barre-reduite:not-first:border-t barre-reduite:not-first:border-sidebar-border barre-reduite:not-first:pt-3";

/**
 * Lien du menu latéral : icône et libellé ; quand la barre est réduite, cible de 40 × 40 px,
 * libellé gardé pour les lecteurs d'écran et montré en infobulle.
 */
export function ElementMenu({
  href,
  libelle,
  icone: Icone,
  actif,
}: {
  href: string;
  libelle: string;
  icone: LucideIcon;
  actif: boolean;
}) {
  return (
    <SidebarMenuItem>
      <AvecInfobulle texte={libelle}>
        <SidebarMenuButton
          asChild
          isActive={actif}
          className="barre-reduite:size-10 barre-reduite:justify-center barre-reduite:px-0"
        >
          <Link href={href} aria-current={actif ? "page" : undefined}>
            <Icone aria-hidden />
            <span className="barre-reduite:sr-only">{libelle}</span>
          </Link>
        </SidebarMenuButton>
      </AvecInfobulle>
    </SidebarMenuItem>
  );
}
