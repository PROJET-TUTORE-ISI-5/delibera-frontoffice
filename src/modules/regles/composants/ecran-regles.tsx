"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formaterDate } from "@/lib/format";
import { routeRegle } from "@/lib/routes";

import {
  actionVersion,
  compterParStatut,
  filtrerRegles,
  porteeRegle,
  resumeConditions,
  STATUT_REGLE,
  type FiltreStatut,
} from "../libelles";
import type { ReglePassageVue } from "../types";

const FILTRES: FiltreStatut[] = ["TOUS", "ACTIVE", "BROUILLON", "ARCHIVEE"];

/**
 * CU02 – Liste des règles de passage (maquette « Règles de passage – liste ») : toutes les
 * versions, filtrées par statut ou par code et niveau. Lecture seule sans REGLE_GERER.
 */
export function EcranRegles({
  regles,
  peutGerer,
}: {
  regles: ReglePassageVue[];
  peutGerer: boolean;
}) {
  const [statut, setStatut] = useState<FiltreStatut>("TOUS");
  const [recherche, setRecherche] = useState("");
  const visibles = useMemo(
    () => filtrerRegles(regles, statut, recherche),
    [regles, statut, recherche],
  );
  const nombres = useMemo(() => compterParStatut(regles), [regles]);

  const colonnes: DataGridColumn<ReglePassageVue>[] = [
    {
      id: "code",
      header: "Code",
      accessor: (r) => r.code,
      cell: (r) => (
        <Link
          href={routeRegle(r.id)}
          className="rounded-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {r.code}
        </Link>
      ),
    },
    { id: "portee", header: "Portée", accessor: porteeRegle, sortable: false },
    {
      id: "conditions",
      header: "Conditions",
      accessor: resumeConditions,
      sortable: false,
      cell: (r) => (
        <span className="line-clamp-2 text-fg-secondary" title={resumeConditions(r)}>
          {resumeConditions(r)}
        </span>
      ),
    },
    {
      id: "version",
      header: "Version",
      accessor: (r) => r.version,
      sortable: false,
      cell: (r) => <span className="tabular-nums">v{r.version}</span>,
    },
    {
      id: "date-effet",
      header: "Date d’effet",
      accessor: (r) => r.dateEffet,
      // Date sans heure : aucun décalage de fuseau.
      cell: (r) => <span className="tabular-nums">{formaterDate(r.dateEffet, "UTC")}</span>,
    },
    {
      id: "statut",
      header: "Statut",
      accessor: (r) => STATUT_REGLE[r.statut].libelle,
      cell: (r) => (
        <Badge variant={STATUT_REGLE[r.statut].variante}>{STATUT_REGLE[r.statut].libelle}</Badge>
      ),
    },
    {
      id: "action",
      header: <span className="sr-only">Action</span>,
      accessor: () => null,
      sortable: false,
      cell: (r) => (
        <Link
          href={routeRegle(r.id)}
          aria-label={`${actionVersion(r, peutGerer)} la règle ${r.code}, version ${r.version}`}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {actionVersion(r, peutGerer)}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar>
        <ToggleGroup
          type="single"
          variant="outline"
          value={statut}
          onValueChange={(v) => v && setStatut(v as FiltreStatut)}
          aria-label="Statut des règles"
        >
          {FILTRES.map((f) => (
            <ToggleGroupItem key={f} value={f}>
              {f === "TOUS" ? "Toutes" : STATUT_REGLE[f].pluriel} ({nombres[f]})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSearch
          value={recherche}
          onValueChange={setRecherche}
          placeholder="Code ou niveau…"
        />
      </FilterBar>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(r) => String(r.id)}
        pageSize={50}
        emptyTitle={regles.length === 0 ? "Aucune règle de passage" : "Aucune règle"}
        emptyDescription={
          regles.length === 0
            ? peutGerer
              ? "Saisissez la première règle à partir de celles du président du jury."
              : "Aucune règle n’a encore été saisie pour l’école."
            : "Aucune règle ne correspond à ces filtres."
        }
      />
      <p className="text-xs text-fg-tertiary">
        « dér. » : condition dérogeable ; le jury peut délibérer jusqu’au seuil limite qui suit.
      </p>
    </div>
  );
}
