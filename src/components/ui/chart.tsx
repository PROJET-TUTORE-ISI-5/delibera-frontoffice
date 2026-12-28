"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";
import { useLocale } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * Graphiques (recharts) : statistiques par niveau, formation et année.
 * `config` associe chaque série à un libellé et une couleur (variable CSS --color-<clé>).
 */
type ChartConfig = Record<string, { label?: React.ReactNode; color?: string; icon?: React.ComponentType }>;

const ChartContext = React.createContext<{ config: ChartConfig } | null>(null);
function useChart() {
  const ctx = React.useContext(ChartContext);
  if (!ctx) throw new Error("useChart doit être utilisé dans <ChartContainer />");
  return ctx;
}

function ChartContainer({
  config,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { config: ChartConfig; children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"] }) {
  const style = Object.fromEntries(Object.entries(config).filter(([, v]) => v.color).map(([k, v]) => [`--color-${k}`, v.color])) as React.CSSProperties;
  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        style={style}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-fg-tertiary [&_.recharts-cartesian-grid_line]:stroke-border-divider [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border-strong [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-black/4 [&_.recharts-surface]:outline-none [&_.recharts-layer]:outline-none",
          className,
        )}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

const ChartTooltip = RechartsPrimitive.Tooltip;

type TooltipItem = { dataKey?: string | number; name?: string | number; value?: number | string; color?: string; payload?: Record<string, unknown> };

function ChartTooltipContent({
  active,
  payload,
  label,
  hideLabel,
  formatter,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: React.ReactNode;
  hideLabel?: boolean;
  formatter?: (value: number | string, name: string) => React.ReactNode;
}) {
  const { config } = useChart();
  const langue = useLocale();
  if (!active || !payload?.length) return null;
  return (
    <div className="grid min-w-36 gap-1.5 rounded-(--radius-row) border border-border-subtle bg-popover px-3 py-2 text-xs shadow-(--shadow-pop)">
      {!hideLabel && label !== undefined ? <p className="font-medium text-fg-primary">{label}</p> : null}
      {payload.map((p) => {
        const key = String(p.dataKey ?? p.name ?? "");
        const conf = config[key];
        return (
          <div key={key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color ?? `var(--color-${key})` }} />
            <span className="flex-1 text-fg-tertiary">{conf?.label ?? p.name}</span>
            <span className="font-medium tabular-nums text-fg-primary">{formatter ? formatter(p.value ?? "", key) : typeof p.value === "number" ? p.value.toLocaleString(langue) : p.value}</span>
          </div>
        );
      })}
    </div>
  );
}

const ChartLegend = RechartsPrimitive.Legend;

function ChartLegendContent({ payload }: { payload?: { dataKey?: string | number; value?: string; color?: string }[] }) {
  const { config } = useChart();
  if (!payload?.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
      {payload.map((p) => {
        const key = String(p.dataKey ?? p.value ?? "");
        return (
          <div key={key} className="flex items-center gap-1.5 text-fg-secondary">
            <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
            {config[key]?.label ?? p.value}
          </div>
        );
      })}
    </div>
  );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig };
