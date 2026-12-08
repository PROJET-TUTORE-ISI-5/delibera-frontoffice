"use client";

import type { ComponentProps, ReactNode } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export type OptionCase = { value: string; label: string; description?: string };

/**
 * Groupe de cases à cocher pour une liste d'identifiants (niveaux couverts, filières, spécialités) :
 * le design system n'a pas de MultiSelect. À placer dans un FormControl, qui lui passe id et
 * aria-invalid.
 */
export function CasesACocher({
  legende,
  requis,
  options,
  valeurs,
  onValeursChange,
  vide,
  className,
  ...props
}: Omit<ComponentProps<"fieldset">, "children"> & {
  legende: ReactNode;
  requis?: boolean;
  options: readonly OptionCase[];
  valeurs: readonly string[];
  onValeursChange: (valeurs: string[]) => void;
  /** Texte affiché quand aucune option n'est proposée. */
  vide: ReactNode;
}) {
  function basculer(valeur: string, coche: boolean) {
    const autres = valeurs.filter((v) => v !== valeur);
    // Garde l'ordre des options, pas l'ordre des clics.
    const suivantes = coche ? [...autres, valeur] : autres;
    onValeursChange(options.map((o) => o.value).filter((v) => suivantes.includes(v)));
  }

  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2", className)} {...props}>
      <legend className="mb-2 flex items-center gap-1 text-sm font-medium text-fg-primary">
        {legende}
        {requis ? (
          <span aria-hidden className="text-destructive">
            *
          </span>
        ) : null}
      </legend>
      {options.length === 0 ? (
        <p className="text-sm text-fg-tertiary">{vide}</p>
      ) : (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={valeurs.includes(o.value)}
                onCheckedChange={(coche) => basculer(o.value, coche === true)}
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-fg-primary">{o.label}</span>
                {o.description ? (
                  <span className="text-xs text-fg-tertiary">{o.description}</span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
