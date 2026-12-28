"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

type CheckboxTreeNode = { id: string; label: React.ReactNode; children?: CheckboxTreeNode[] };

function leaves(n: CheckboxTreeNode): string[] {
  return n.children?.length ? n.children.flatMap(leaves) : [n.id];
}

function TreeNode({
node,
depth,
checked,
set,
defaultExpanded,
}: {
node: CheckboxTreeNode;
depth: number;
checked: Set<string>;
set: (next: Set<string>) => void;
defaultExpanded: boolean;
}) {
  const t = useTranslations("ui");
  const [open, setOpen] = React.useState(defaultExpanded);
  const ls = leaves(node);
  const n = ls.filter((l) => checked.has(l)).length;
  const state: boolean | "indeterminate" = n === 0 ? false : n === ls.length ? true : "indeterminate";
  const id = `cbt-${node.id}`;
  return (
    <li role="treeitem" aria-expanded={node.children ? open : undefined} aria-selected={state === true}>
      <div className="flex h-8 items-center gap-1.5 rounded-md pr-2 hover:bg-black/4 dark:hover:bg-white/5" style={{ paddingLeft: depth * 20 + 4 }}>
        {node.children?.length ? (
          <button type="button" aria-label={open ? t("replier") : t("deplier")} onClick={() => setOpen(!open)} className="flex size-5 cursor-pointer items-center justify-center rounded text-fg-tertiary hover:text-fg-primary">
            <ChevronRightIcon className={cn("size-4 transition-transform", open && "rotate-90")} />
          </button>
        ) : (
          <span className="size-5" />
        )}
        <Checkbox
          id={id}
          checked={state}
          onCheckedChange={() => {
            const next = new Set(checked);
            if (state === true) ls.forEach((l) => next.delete(l));
            else ls.forEach((l) => next.add(l));
            set(next);
          }}
        />
        <label htmlFor={id} className="flex-1 cursor-pointer truncate text-sm text-fg-primary">{node.label}</label>
        {node.children?.length ? <span className="text-xs tabular-nums text-fg-tertiary">{n}/{ls.length}</span> : null}
      </div>
      {node.children?.length && open ? (
        <ul role="group">
          {node.children.map((c) => <TreeNode key={c.id} node={c} depth={depth + 1} checked={checked} set={set} defaultExpanded={defaultExpanded} />)}
        </ul>
      ) : null}
    </li>
  );
}

/** Arbre de cases à cocher (filières > niveaux > UE) : cocher un parent coche ses enfants ; état partiel = indéterminé. */
function CheckboxTree({
  nodes,
  value,
  defaultValue = [],
  onValueChange,
  defaultExpanded = true,
  className,
}: {
  nodes: CheckboxTreeNode[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (ids: string[]) => void;
  defaultExpanded?: boolean;
  className?: string;
}) {
  const [inner, setInner] = React.useState<string[]>(defaultValue);
  const checked = new Set(value ?? inner);
  const set = (next: Set<string>) => {
    const arr = [...next];
    setInner(arr);
    onValueChange?.(arr);
  };

  return (
    <ul role="tree" aria-multiselectable data-slot="checkbox-tree" className={cn("space-y-0.5", className)}>
      {nodes.map((n) => <TreeNode key={n.id} node={n} depth={0} checked={checked} set={set} defaultExpanded={defaultExpanded} />)}
    </ul>
  );
}

export { CheckboxTree, type CheckboxTreeNode };
