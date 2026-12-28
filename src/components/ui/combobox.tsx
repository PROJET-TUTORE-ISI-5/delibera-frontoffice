"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type ComboboxOption = { value: string; label: string; description?: string; disabled?: boolean };

/**
 * Liste déroulante avec recherche intégrée.
 * Charte : à utiliser dès 10 options (écoles, cycles, niveaux, UE, étudiants).
 */
function Combobox({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  size = "lg",
  disabled,
  className,
  id,
  "aria-invalid": ariaInvalid,
}: {
  options: ComboboxOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  size?: "sm" | "lg";
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-invalid"?: boolean;
}) {
  const t = useTranslations("ui");
  placeholder ??= t("choisir");
  searchPlaceholder ??= t("rechercher");
  emptyText ??= t("aucunResultat");
  const [open, setOpen] = React.useState(false);
  const [inner, setInner] = React.useState(defaultValue ?? "");
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          data-slot="combobox-trigger"
          className={cn(
            "flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-[rgba(39,39,42,0.15)] bg-bg-surface px-2.5 text-left text-fg-primary shadow-xs outline-none transition-[box-shadow,border-color] focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/10 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-fg-tertiary aria-invalid:border-[#d42422] dark:border-input dark:bg-white/5",
            size === "lg" ? "h-9 text-sm" : "h-8 text-xs",
            className,
          )}
        >
          <span className={cn("truncate", !selected && "text-fg-tertiary")}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDownIcon className="size-4 shrink-0 text-fg-tertiary" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.value}`}
                  disabled={o.disabled}
                  onSelect={() => {
                    setInner(o.value);
                    onValueChange?.(o.value);
                    setOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{o.label}</p>
                    {o.description ? <p className="truncate text-xs text-fg-tertiary">{o.description}</p> : null}
                  </div>
                  <CheckIcon className={cn("!text-brand-blue", o.value === current ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export { Combobox, type ComboboxOption };
