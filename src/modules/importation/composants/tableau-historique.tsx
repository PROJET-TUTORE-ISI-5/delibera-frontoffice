"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { formaterDateHeure } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import { nombre, STATUTS, TYPES } from "../libelles";
import type { ImportVue, PageImports } from "../types";

function colonnes(fuseau: string): DataGridColumn<ImportVue>[] {
  return [
    {
      id: "date",
      header: "Date",
      accessor: (x) => x.dateImport,
      cell: (x) => formaterDateHeure(`${x.dateImport}Z`, fuseau),
      sortable: true,
    },
    { id: "type", header: "Type", accessor: (x) => TYPES[x.type].libelle, filterable: true },
    { id: "fichier", header: "Fichier", accessor: (x) => x.nomFichier, filterable: true },
    {
      id: "statut",
      header: "Statut",
      accessor: (x) => STATUTS[x.statut],
      cell: (x) => (
        <Badge variant={x.statut === "VALIDE" ? "success-soft" : "neutral"} size="sm">
          {STATUTS[x.statut]}
        </Badge>
      ),
    },
    { id: "lues", header: "Lignes", accessor: (x) => x.nbLignes, numeric: true },
    { id: "importees", header: "Importées", accessor: (x) => x.nbImportees, numeric: true },
    { id: "exclues", header: "Exclues", accessor: (x) => x.nbExclues, numeric: true },
    { id: "anomalies", header: "En anomalie", accessor: (x) => x.nbAnomalies, numeric: true },
  ];
}

/** Historique des imports (CU03), paginé par l'API ; `page` commence à 1. */
export function TableauHistorique({
  page,
  donnees,
  fuseau,
}: {
  page: number;
  donnees: PageImports;
  fuseau: string;
}) {
  const total = donnees.page.totalPages;
  const lien = (p: number) => `${ROUTES.historiqueImports}?page=${p}`;
  return (
    <div className="flex flex-col gap-3">
      <DataGrid<ImportVue>
        data={donnees.content}
        columns={colonnes(fuseau)}
        getRowId={(x) => String(x.id)}
        emptyTitle="Aucun import"
        emptyDescription="Les fichiers importés apparaîtront ici, avec leur rapport."
      />
      <div className="flex items-center justify-between text-xs text-fg-tertiary">
        <span>{nombre(donnees.page.totalElements)} import(s)</span>
        <span className="flex gap-3">
          {page > 1 ? <Link href={lien(page - 1)}>Page précédente</Link> : null}
          {page < total ? <Link href={lien(page + 1)}>Page suivante</Link> : null}
        </span>
      </div>
    </div>
  );
}
