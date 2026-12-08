import * as React from "react";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

/** Panneau de réglages : sections titrées, une ligne par réglage (libellé + description à gauche, contrôle à droite). */
const SettingsPanel = withRef(function SettingsPanel({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="settings-panel" className={cn("flex flex-col gap-6", className)} {...props} />;
});

const SettingsSection = withRef(function SettingsSection({
  className,
  title,
  description,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & { title: React.ReactNode; description?: React.ReactNode }) {
  return (
    <section data-slot="settings-section" className={cn("grid gap-4 md:grid-cols-[240px_1fr]", className)} {...props}>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold tracking-tight text-fg-primary">{title}</h3>
        {description ? <p className="text-xs text-fg-tertiary">{description}</p> : null}
      </div>
      <div className="divide-y divide-border-divider rounded-(--radius-card) bg-bg-surface shadow-(--shadow-card)">{children}</div>
    </section>
  );
});

const SettingsRow = withRef(function SettingsRow({
  className,
  label,
  description,
  htmlFor,
  children,
  ...props
}: React.ComponentProps<"div"> & { label: React.ReactNode; description?: React.ReactNode; htmlFor?: string }) {
  return (
    <div data-slot="settings-row" className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-3.5", className)} {...props}>
      <div className="min-w-0 flex-1 space-y-0.5">
        <label htmlFor={htmlFor} className="text-sm font-medium text-fg-primary">{label}</label>
        {description ? <p className="text-xs text-fg-tertiary">{description}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
});

export { SettingsPanel, SettingsSection, SettingsRow };
