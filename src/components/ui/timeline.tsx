import * as React from "react";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

/** Chronologie verticale : journal d'audit, historique des notes et décisions. */
const Timeline = withRef(function Timeline({ className, ...props }: React.ComponentProps<"ol">) {
  return <ol data-slot="timeline" className={cn("relative", className)} {...props} />;
});

const TimelineItem = withRef(function TimelineItem({
  className,
  tone = "neutral",
  icon,
  title,
  time,
  children,
  ...props
}: Omit<React.ComponentProps<"li">, "title"> & {
  tone?: "neutral" | "brand" | "success" | "warning" | "danger";
  icon?: React.ReactNode;
  title: React.ReactNode;
  time?: React.ReactNode;
}) {
  const dot = {
    neutral: "bg-bg-surface text-fg-tertiary ring-border-subtle",
    brand: "bg-brand-blue-soft text-brand-blue-deep ring-brand-blue/20",
    success: "bg-status-success-soft text-status-success ring-status-success/20",
    warning: "bg-status-warning-soft text-badge-orange ring-status-warning/25",
    danger: "bg-status-danger-soft text-status-danger ring-status-danger/20",
  }[tone];
  return (
    <li data-slot="timeline-item" className={cn("relative flex gap-3 pb-5 last:pb-0 [&:not(:last-child)>span:first-child]:after:absolute [&:not(:last-child)>span:first-child]:after:top-7 [&:not(:last-child)>span:first-child]:after:bottom-0 [&:not(:last-child)>span:first-child]:after:left-[11px] [&:not(:last-child)>span:first-child]:after:w-px [&:not(:last-child)>span:first-child]:after:bg-border-divider", className)} {...props}>
      <span className={cn("relative z-[1] flex size-6 shrink-0 items-center justify-center rounded-full ring-1 [&_svg]:size-3.5", dot)}>
        {icon ?? <span className="size-1.5 rounded-full bg-current" />}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm font-medium text-fg-primary">{title}</p>
          {time ? <time className="text-xs tabular-nums text-fg-tertiary">{time}</time> : null}
        </div>
        {children ? <div className="mt-0.5 text-sm text-fg-secondary">{children}</div> : null}
      </div>
    </li>
  );
});

export { Timeline, TimelineItem };
