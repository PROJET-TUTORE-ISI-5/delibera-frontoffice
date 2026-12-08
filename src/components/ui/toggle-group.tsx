"use client";

import * as React from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";
import { toggleVariants } from "@/components/ui/toggle";

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants>>({ size: "md", variant: "default" });

/** Groupe de bascules : choix unique (type="single") ou multiple (type="multiple"). */
const ToggleGroup = withRef(function ToggleGroup({
  className,
  variant,
  size,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      className={cn(
        "inline-flex w-fit items-center gap-0.5 rounded-(--radius-row) p-0.5",
        variant === "outline" ? "border border-border-subtle bg-bg-surface shadow-xs dark:bg-white/5" : "bg-black/6 dark:bg-white/8",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
});

const ToggleGroupItem = withRef(function ToggleGroupItem({ className, variant, size, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>) {
  const ctx = React.useContext(ToggleGroupContext);
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        toggleVariants({ variant: "default", size: ctx.size ?? size }),
        "rounded-[8px] data-[state=on]:bg-bg-surface data-[state=on]:text-fg-primary data-[state=on]:shadow-(--shadow-button) dark:data-[state=on]:bg-white/12",
        className,
      )}
      {...props}
    />
  );
});

export { ToggleGroup, ToggleGroupItem };
