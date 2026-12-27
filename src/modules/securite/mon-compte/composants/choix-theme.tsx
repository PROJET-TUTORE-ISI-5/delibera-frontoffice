"use client";

import { MonitorIcon, MoonIcon, SunIcon, type LucideIcon } from "lucide-react";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { estTheme, type Theme } from "@/lib/theme/theme";
import { useTheme } from "@/lib/theme/use-theme";

const OPTIONS: { valeur: Theme; libelle: string; aide: string; Icone: LucideIcon }[] = [
  { valeur: "clair", libelle: "Clair", aide: "Fond blanc", Icone: SunIcon },
  {
    valeur: "sombre",
    libelle: "Sombre",
    aide: "Fond sombre, plus reposant le soir",
    Icone: MoonIcon,
  },
  {
    valeur: "systeme",
    libelle: "Système",
    aide: "Suit le réglage de votre appareil",
    Icone: MonitorIcon,
  },
];

/**
 * Choix du thème (fiche 0018) dans « Mon compte » : clair, sombre ou celui du système. Appliqué
 * aussitôt, retenu dans ce navigateur seulement.
 */
export function ChoixTheme() {
  const [theme, choisir] = useTheme();
  return (
    <RadioGroup
      aria-label="Thème"
      value={theme}
      onValueChange={(valeur) => {
        if (estTheme(valeur)) choisir(valeur);
      }}
      className="gap-0 divide-y divide-border-divider"
    >
      {OPTIONS.map(({ valeur, libelle, aide, Icone }) => {
        const id = `theme-${valeur}`;
        return (
          <label
            key={valeur}
            htmlFor={id}
            className="flex cursor-pointer items-center gap-3 py-2.5"
          >
            <RadioGroupItem id={id} value={valeur} />
            <Icone aria-hidden className="size-4 shrink-0 text-fg-tertiary" />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm text-fg-primary">{libelle}</span>
              <span className="text-xs text-fg-tertiary">{aide}</span>
            </span>
          </label>
        );
      })}
    </RadioGroup>
  );
}
