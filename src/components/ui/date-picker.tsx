"use client";

import * as React from "react";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const fmt = (d: Date) => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });

/** Sélecteur de date (date de délibération, date limite de saisie). */
function DatePicker({
  value,
  defaultValue,
  onValueChange,
  placeholder = "Choisir une date",
  disabled,
  className,
  id,
  calendarProps,
}: {
  value?: Date;
  defaultValue?: Date;
  onValueChange?: (d: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  calendarProps?: Omit<React.ComponentProps<typeof Calendar>, "mode" | "selected" | "onSelect">;
}) {
  const [open, setOpen] = React.useState(false);
  const [inner, setInner] = React.useState<Date | undefined>(defaultValue);
  const date = value ?? inner;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          disabled={disabled}
          data-slot="date-picker-trigger"
          className={cn(
            "flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-[rgba(39,39,42,0.15)] bg-bg-surface px-2.5 text-left text-sm text-fg-primary shadow-xs outline-none focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/10 disabled:cursor-not-allowed disabled:bg-neutral-100 dark:border-input dark:bg-white/5",
            className,
          )}
        >
          <CalendarIcon className="size-4 text-fg-tertiary" />
          <span className={cn(!date && "text-fg-tertiary")}>{date ? fmt(date) : placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            setInner(d);
            onValueChange?.(d);
            setOpen(false);
          }}
          {...(calendarProps as object)}
        />
      </PopoverContent>
    </Popover>
  );
}

export { DatePicker };
