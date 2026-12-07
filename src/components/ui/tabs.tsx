"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

/** Onglets segmentés (pilule grise) ou soulignés (bleu). */

const Tabs = withRef(function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-3", className)} {...props} />;
});

/** variant "segmented" : pilule grise ; "underline" : soulignement bleu. */
const TabsList = withRef(function TabsList({ className, variant = "segmented", ...props }: React.ComponentProps<typeof TabsPrimitive.List> & { variant?: "segmented" | "underline" }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(
        "group/tabs inline-flex w-fit items-center",
        variant === "segmented" && "h-9 gap-0.5 rounded-(--radius-row) bg-black/6 p-0.5 dark:bg-white/8",
        variant === "underline" && "h-10 gap-4 border-b border-border-divider",
        className,
      )}
      {...props}
    />
  );
});

const TabsTrigger = withRef(function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-full cursor-pointer items-center justify-center gap-1.5 text-sm font-medium tracking-tight whitespace-nowrap text-fg-tertiary outline-none transition-[color,background-color,box-shadow] hover:text-fg-primary focus-visible:shadow-(--shadow-focus) disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
        "group-data-[variant=segmented]/tabs:rounded-[8px] group-data-[variant=segmented]/tabs:px-3 group-data-[variant=segmented]/tabs:data-[state=active]:bg-bg-surface group-data-[variant=segmented]/tabs:data-[state=active]:text-fg-primary group-data-[variant=segmented]/tabs:data-[state=active]:shadow-(--shadow-button) dark:group-data-[variant=segmented]/tabs:data-[state=active]:bg-white/12",
        "group-data-[variant=underline]/tabs:-mb-px group-data-[variant=underline]/tabs:border-b-2 group-data-[variant=underline]/tabs:border-transparent group-data-[variant=underline]/tabs:px-0.5 group-data-[variant=underline]/tabs:data-[state=active]:border-brand-blue group-data-[variant=underline]/tabs:data-[state=active]:text-fg-primary",
        className,
      )}
      {...props}
    />
  );
});

const TabsContent = withRef(function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("flex-1 outline-none", className)} {...props} />;
});

export { Tabs, TabsList, TabsTrigger, TabsContent };
