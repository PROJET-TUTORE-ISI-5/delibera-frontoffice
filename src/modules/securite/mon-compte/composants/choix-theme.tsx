"use client";

import { MonitorIcon, MoonIcon, SunIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { estTheme, type Theme } from "@/lib/theme/theme";
import { useTheme } from "@/lib/theme/use-theme";

/** Libellés : « securite.monCompte.theme » du catalogue (décision 0019). */
const OPTIONS: { valeur: Theme; Icone: LucideIcon }[] = [
  { valeur: "clair", Icone: SunIcon },
  { valeur: "sombre", Icone: MoonIcon },
  { valeur: "systeme", Icone: MonitorIcon },
];

/**
 * Choix du thème (fiche 0018) dans « Mon compte » : clair, sombre ou celui du système. Appliqué
 * aussitôt, retenu dans ce navigateur seulement.
 */
export function ChoixTheme() {
  const t = useTranslations("securite.monCompte.theme");
  const [theme, choisir] = useTheme();
  return (
    <RadioGroup
      aria-label={t("groupe")}
      value={theme}
      onValueChange={(valeur) => {
        if (estTheme(valeur)) choisir(valeur);
      }}
      className="gap-0 divide-y divide-border-divider"
    >
      {OPTIONS.map(({ valeur, Icone }) => {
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
              <span className="text-sm text-fg-primary">{t(valeur)}</span>
              <span className="text-xs text-fg-tertiary">{t(`${valeur}Aide`)}</span>
            </span>
          </label>
        );
      })}
    </RadioGroup>
  );
}
