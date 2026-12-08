import * as React from "react";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

/** Liste compacte clé / valeur, séparée par des filets (situation académique, EC non validés). */
const List = withRef(function List({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="list" className={cn("divide-y divide-border-divider", className)} {...props} />;
});

const ListItem = withRef(function ListItem({
  className,
  leading,
  label,
  description,
  value,
  trailing,
  ...props
}: Omit<React.ComponentProps<"li">, "value"> & {
  leading?: React.ReactNode;
  label: React.ReactNode;
  description?: React.ReactNode;
  value?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <li data-slot="list-item" className={cn("flex items-center gap-3 py-2.5 text-sm", className)} {...props}>
      {leading ? <span className="flex shrink-0 items-center text-fg-tertiary [&_svg]:size-4">{leading}</span> : null}
      <div className="min-w-0 flex-1">
        <p className="truncate text-fg-primary">{label}</p>
        {description ? <p className="truncate text-xs text-fg-tertiary">{description}</p> : null}
      </div>
      {value !== undefined ? <span className="shrink-0 font-medium tabular-nums text-fg-primary">{value}</span> : null}
      {trailing}
    </li>
  );
});

export { List, ListItem };
