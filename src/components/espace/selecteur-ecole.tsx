"use client";

import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { changerEcole } from "@/modules/securite/ecole-active";
import type { EcoleAccessible } from "@/modules/securite/types";

import { VignetteEcole } from "./vignette-ecole";

/**
 * École de la barre supérieure, avec le sélecteur des autres écoles du compte (décision 0044 de
 * l'API) : un compte rattaché à une seule école garde la simple vignette. Le choix ouvre l'autre
 * école dans la même session, puis le tableau de bord. Quand l'école a sa propre adresse
 * (décision 0053), le choix y conduit : la session y est partagée et s'aligne sur cette école.
 */
export function SelecteurEcole({
  ecole,
  logo,
  autres,
}: {
  ecole: EcoleAccessible;
  logo?: string;
  autres: readonly EcoleAccessible[];
}) {
  const t = useTranslations("selecteurEcole");
  const [enCours, demarrer] = useTransition();
  const vignette = <VignetteEcole code={ecole.code} nom={ecole.nom} logo={logo} />;
  if (autres.length === 0) return vignette;

  function choisir(cible: EcoleAccessible) {
    if (cible.adresse) {
      window.location.assign(adresseDeLEcole(cible.adresse));
      return;
    }
    demarrer(async () => {
      const echec = await changerEcole(cible.id);
      if (echec) toast.error(echec.message);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={enCours}
        aria-label={t("changer", { ecole: ecole.nom })}
        className="flex min-w-0 items-center gap-1 rounded-md px-1.5 py-1 text-white/90 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
      >
        {vignette}
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-64">
        <DropdownMenuLabel>{t("titre")}</DropdownMenuLabel>
        <DropdownMenuItem disabled>
          <Check />
          <span className="truncate">
            {ecole.code} · {ecole.nom}
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {autres.map((autre) => (
          <DropdownMenuItem key={autre.id} onSelect={() => choisir(autre)}>
            <span className="size-4" aria-hidden />
            <span className="truncate">
              {autre.code} · {autre.nom}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Accueil de l'école à son adresse, sous le chemin du client web. */
export function adresseDeLEcole(adresse: string): string {
  return `${adresse}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;
}
