"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { enregistrerLangue } from "@/i18n/choix-langue";
import { estLangue, LANGUES, NOM_LANGUE } from "@/i18n/langues";
import { cn } from "@/lib/utils";

/**
 * Sélecteur de la langue de l'interface (décision 0019). Chaque langue est nommée dans sa propre
 * langue (« English », « Français ») : on la reconnaît même sans comprendre la langue affichée.
 */
export function ChoixLangue({ className }: { className?: string }) {
  const langue = useLocale();
  const t = useTranslations("langue");
  return (
    <Select
      value={langue}
      onValueChange={(valeur) => {
        if (estLangue(valeur) && valeur !== langue) enregistrerLangue(valeur);
      }}
    >
      <SelectTrigger size="sm" aria-label={t("choisir")} className={cn("w-40", className)}>
        <Languages aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LANGUES.map((l) => (
          <SelectItem key={l} value={l} lang={l}>
            {NOM_LANGUE[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
