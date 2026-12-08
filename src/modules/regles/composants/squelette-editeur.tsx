import { Skeleton } from "@/components/ui/skeleton";

/** Attente d'un éditeur de M4 (règle ou jeu de paramètres). */
export function SqueletteEditeur() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-16 w-1/2" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
