"use client";

import * as React from "react";
import { Toggle as TogglePrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-medium tracking-tight whitespace-nowrap text-fg-secondary outline-none transition-[color,background-color,box-shadow] hover:bg-black/6 hover:text-fg-primary focus-visible:shadow-(--shadow-focus) disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-brand-blue-soft data-[state=on]:text-brand-blue-deep dark:hover:bg-white/8 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "border border-border-subtle bg-bg-surface shadow-xs dark:bg-white/5",
      },
      size: { sm: "h-8 min-w-8 px-2", md: "h-9 min-w-9 px-2.5", lg: "h-10 min-w-10 px-3" },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

/** Bouton bascule (on/off) : afficher les EC non validés, mode compact… */
const Toggle = withRef(function Toggle({ className, variant, size, ...props }: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, size }), className)} {...props} />;
});

export { Toggle, toggleVariants };
