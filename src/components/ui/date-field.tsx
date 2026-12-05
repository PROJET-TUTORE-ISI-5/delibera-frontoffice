"use client";

import * as React from "react";
import { CalendarIcon } from "lucide-react";

import { withRef } from "@/lib/with-ref";
import { Input, type InputProps } from "@/components/ui/input";

function parse(s: string): Date | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!m) return undefined;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return d.getDate() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 ? d : undefined;
}
const format = (d: Date) => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Saisie clavier d'une date au format jj/mm/aaaa (les barres s'ajoutent toutes seules). */
const DateField = withRef(function DateField({
  value,
  defaultValue,
  onValueChange,
  ...props
}: Omit<InputProps, "value" | "defaultValue" | "onChange"> & {
  value?: Date;
  defaultValue?: Date;
  onValueChange?: (d: Date | undefined) => void;
}) {
  const [text, setText] = React.useState(() => (value ?? defaultValue ? format((value ?? defaultValue)!) : ""));
  React.useEffect(() => {
    if (value) setText(format(value));
  }, [value]);
  const invalid = text.length === 10 && !parse(text);
  return (
    <Input
      inputMode="numeric"
      placeholder="jj/mm/aaaa"
      maxLength={10}
      leftItem={<CalendarIcon />}
      value={text}
      aria-invalid={invalid || props["aria-invalid"] || undefined}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
        const next = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join("/");
        setText(next);
        onValueChange?.(next.length === 10 ? parse(next) : undefined);
      }}
      {...props}
    />
  );
});

export { DateField };
