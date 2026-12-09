"use client";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

import { TAILLE_PAGE } from "../filtres";

/** Pages à montrer : la première, la dernière, la courante et ses voisines ; `null` = ellipse. */
export function pagesVisibles(courante: number, total: number): (number | null)[] {
  const pages: (number | null)[] = [];
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - courante) <= 1) pages.push(p);
    else if (pages.at(-1) !== null) pages.push(null);
  }
  return pages;
}

/** Pagination du journal, côté API (50 par page) ; `page` commence à 1. */
export function PaginationJournal({
  page,
  totalPages,
  totalElements,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  onPage: (page: number) => void;
}) {
  const debut = (page - 1) * TAILLE_PAGE + 1;
  const fin = Math.min(totalElements, page * TAILLE_PAGE);
  const aller = (p: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (p >= 1 && p <= totalPages && p !== page) onPage(p);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-tertiary">
      <span className="tabular-nums">
        {debut.toLocaleString("fr-FR")}–{fin.toLocaleString("fr-FR")} sur{" "}
        {totalElements.toLocaleString("fr-FR")}
      </span>
      {totalPages > 1 ? (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#" aria-disabled={page === 1} onClick={aller(page - 1)} />
            </PaginationItem>
            {pagesVisibles(page, totalPages).map((p, i) =>
              p === null ? (
                <PaginationItem key={`e${i}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={p}>
                  <PaginationLink href="#" isActive={p === page} onClick={aller(p)}>
                    {p}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}
            <PaginationItem>
              <PaginationNext
                href="#"
                aria-disabled={page === totalPages}
                onClick={aller(page + 1)}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  );
}
