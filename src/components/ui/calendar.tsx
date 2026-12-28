"use client";

import * as React from "react";
import { DayPicker, type DayPickerProps } from "react-day-picker";
import { enGB, fr } from "react-day-picker/locale";
import { useLocale } from "next-intl";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/** Calendrier (react-day-picker), dans la langue de l’interface, semaine commençant le lundi. */
function Calendar({ className, classNames, showOutsideDays = true, ...props }: DayPickerProps) {
  const langue = useLocale();
  return (
    <DayPicker
      locale={langue === "en" ? enGB : fr}
      showOutsideDays={showOutsideDays}
      className={cn("w-fit p-3 text-sm", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex w-full flex-col gap-3",
        nav: "absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous: cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8"),
        button_next: cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8"),
        month_caption: "flex h-8 items-center justify-center px-8",
        caption_label: "text-sm font-medium capitalize",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-9 text-[0.75rem] font-normal text-fg-tertiary capitalize",
        week: "mt-1 flex w-full",
        day: "relative size-9 p-0 text-center",
        day_button: cn(
          "flex size-9 cursor-pointer items-center justify-center rounded-md tabular-nums text-fg-primary outline-none hover:bg-black/6 focus-visible:shadow-(--shadow-focus) dark:hover:bg-white/8",
        ),
        selected: "[&>button]:bg-brand-blue [&>button]:text-white [&>button]:hover:bg-brand-blue-press",
        range_start: "rounded-l-md bg-brand-blue-soft",
        range_middle: "bg-brand-blue-soft [&>button]:!bg-transparent [&>button]:!text-brand-blue-deep",
        range_end: "rounded-r-md bg-brand-blue-soft",
        today: "[&>button]:font-semibold [&>button]:ring-1 [&>button]:ring-brand-blue/40",
        outside: "[&>button]:text-fg-quaternary",
        disabled: "[&>button]:pointer-events-none [&>button]:text-fg-quaternary [&>button]:opacity-50",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: c }) =>
          orientation === "left" ? <ChevronLeftIcon className={cn("size-4", c)} /> : <ChevronRightIcon className={cn("size-4", c)} />,
      }}
      {...props}
    />
  );
}

export { Calendar };
