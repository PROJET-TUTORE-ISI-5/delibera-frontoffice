"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { useFormatage } from "@/i18n/formatage";
import { type Texte, useTexte } from "@/i18n/texte";
import type { Formatage } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import { STATUTS, TYPES } from "../libelles";
import type { ImportVue, PageImports } from "../types";

function colonnes(
  t: ReturnType<typeof useTranslations<"importation.ecrans">>,
  texte: Texte,
  formaterDateHeure: Formatage["formaterDateHeure"],
  fuseau: string,
): DataGridColumn<ImportVue>[] {
  return [
    {
      id: "date",
      header: t("date"),
      accessor: (x) => x.dateImport,
      cell: (x) => formaterDateHeure(`${x.dateImport}Z`, fuseau),
      sortable: true,
    },
    {
      id: "type",
      header: t("type"),
      accessor: (x) => texte(TYPES[x.type].libelle),
      filterable: true,
    },
    { id: "fichier", header: t("fichier"), accessor: (x) => x.nomFichier, filterable: true },
    {
      id: "statut",
      header: t("statut"),
      accessor: (x) => texte(STATUTS[x.statut]),
      cell: (x) => (
        <Badge variant={x.statut === "VALIDE" ? "success-soft" : "neutral"} size="sm">
          {texte(STATUTS[x.statut])}
        </Badge>
      ),
    },
    { id: "lues", header: t("lignes"), accessor: (x) => x.nbLignes, numeric: true },
    { id: "importees", header: t("importees"), accessor: (x) => x.nbImportees, numeric: true },
    { id: "exclues", header: t("exclues"), accessor: (x) => x.nbExclues, numeric: true },
    { id: "anomalies", header: t("anomalie"), accessor: (x) => x.nbAnomalies, numeric: true },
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
  const t = useTranslations("importation.ecrans");
  const texte = useTexte();
  const { formaterDateHeure } = useFormatage();
  const total = donnees.totalPages;
  const lien = (p: number) => `${ROUTES.historiqueImports}?page=${p}`;
  return (
    <div className="flex flex-col gap-3">
      <DataGrid<ImportVue>
        data={donnees.content}
        columns={colonnes(t, texte, formaterDateHeure, fuseau)}
        getRowId={(x) => String(x.id)}
        emptyTitle={t("aucunImport")}
        emptyDescription={t("fichiersImportesApparaitrontIci")}
      />
      <div className="flex items-center justify-between text-xs text-fg-tertiary">
        <span>{t("nImports", { n: donnees.totalElements })}</span>
        <span className="flex gap-3">
          {page > 1 ? <Link href={lien(page - 1)}>{t("pagePrecedente")}</Link> : null}
          {page < total ? <Link href={lien(page + 1)}>{t("pageSuivante")}</Link> : null}
        </span>
      </div>
    </div>
  );
}
