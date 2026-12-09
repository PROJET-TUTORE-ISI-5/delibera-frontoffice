import * as React from "react";

import { cn } from "@/lib/utils";

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Surligne les occurrences de la recherche dans un texte, sans tenir compte des accents ni de la casse. */
function SearchHighlight({ text, query, className }: { text: string; query: string; className?: string }) {
  const q = strip(query.trim());
  if (!q) return <>{text}</>;
  const hay = strip(text);
  const parts: React.ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < text.length) {
    const j = hay.indexOf(q, i);
    if (j < 0) {
      parts.push(text.slice(i));
      break;
    }
    if (j > i) parts.push(text.slice(i, j));
    parts.push(
      <mark key={k++} data-slot="search-highlight" className={cn("rounded-[3px] bg-state-highlight px-0.5 text-inherit", className)}>
        {text.slice(j, j + q.length)}
      </mark>,
    );
    i = j + q.length;
  }
  return <>{parts}</>;
}

export { SearchHighlight };
