"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useTexte, useTraducteurLibre } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
  const texte = useTexte();
  const tl = useTraducteurLibre();
  const { formaterDate } = useFormatage();
  const t = useTranslations("regles.ecrans");
  const [statut, setStatut] = useState<FiltreStatut>("TOUS");
  const [recherche, setRecherche] = useState("");
  const visibles = useMemo(
    () => filtrerRegles(tl, regles, statut, recherche),
    [tl, regles, statut, recherche],
  );
  const nombres = useMemo(() => compterParStatut(regles), [regles]);

  const colonnes: DataGridColumn<ReglePassageVue>[] = [
    {
      id: "code",
      header: t("codeCol"),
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
    { id: "portee", header: t("portee"), accessor: (r) => porteeRegle(tl, r), sortable: false },
    {
      id: "conditions",
      header: t("conditions"),
      accessor: (r) => resumeConditions(tl, r),
      sortable: false,
      cell: (r) => (
        <span className="line-clamp-2 text-fg-secondary" title={resumeConditions(tl, r)}>
          {resumeConditions(tl, r)}
        </span>
      ),
    },
    {
      id: "version",
      header: t("version"),
      accessor: (r) => r.version,
      sortable: false,
      cell: (r) => <span className="tabular-nums">v{r.version}</span>,
    },
    {
      id: "date-effet",
      header: t("dateEffet"),
      accessor: (r) => r.dateEffet,
      // Date sans heure : aucun décalage de fuseau.
      cell: (r) => <span className="tabular-nums">{formaterDate(r.dateEffet, "UTC")}</span>,
    },
    {
      id: "statut",
      header: t("statut"),
      accessor: (r) => texte(STATUT_REGLE[r.statut].libelle),
      cell: (r) => (
        <Badge variant={STATUT_REGLE[r.statut].variante}>
          {texte(STATUT_REGLE[r.statut].libelle)}
        </Badge>
      ),
    },
    {
      id: "action",
      header: <span className="sr-only">{t("action")}</span>,
      accessor: () => null,
      sortable: false,
      cell: (r) => (
        <Link
          href={routeRegle(r.id)}
          aria-label={t("regleVersion", {
            actionVersion: texte(actionVersion(r, peutGerer)),
            code: r.code,
            version: r.version,
          })}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {texte(actionVersion(r, peutGerer))}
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
          aria-label={t("statutRegles")}
        >
          {FILTRES.map((f) => (
            <ToggleGroupItem key={f} value={f}>
              {f === "TOUS" ? t("toutes") : texte(STATUT_REGLE[f].pluriel)} ({nombres[f]})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSearch
          value={recherche}
          onValueChange={setRecherche}
          placeholder={t("codeOuNiveau")}
        />
      </FilterBar>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(r) => String(r.id)}
        pageSize={50}
        emptyTitle={regles.length === 0 ? t("aucuneReglePassage") : t("aucuneRegle")}
        emptyDescription={
          regles.length === 0
            ? peutGerer
              ? t("saisissezPremiereReglePartir")
              : t("aucuneRegleEncoreEte")
            : t("aucuneRegleCorrespondCes")
        }
      />
      <p className="text-xs text-fg-tertiary">{t("legendeDer")}</p>
    </div>
  );
}
