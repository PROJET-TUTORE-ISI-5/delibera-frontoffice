"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import type { DesignationJury } from "@/lib/permissions";

import { cheminDeliberation, QUALITES, STATUTS } from "../libelles";
import type { DeliberationVue } from "../types";

/** Liste des délibérations visibles (CU04) ; un clic ouvre le tableau de bord. */
export function ListeDeliberations({
  deliberations,
  jurys,
  fuseau,
}: {
  deliberations: DeliberationVue[];
  /** Désignations de l'utilisateur, pour la colonne « Votre rôle ». */
  jurys: readonly DesignationJury[];
  fuseau: string;
}) {
  const texte = useTexte();
  const { formaterDateHeure } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const qualite = (d: DeliberationVue) => jurys.find((j) => j.deliberationId === d.id)?.qualite;
  const colonnes: DataGridColumn<DeliberationVue>[] = [
    {
      id: "niveau",
      header: t("deliberation"),
      accessor: (d) => `${d.niveauCode} ${d.cycleLibelle}`,
      cell: (d) => (
        <span className="flex flex-col">
          <span className="font-medium text-fg-primary">{d.niveauCode}</span>
          <span className="text-xs text-fg-tertiary">{d.cycleLibelle}</span>
        </span>
      ),
      filterable: true,
    },
    { id: "annee", header: t("annee"), accessor: (d) => d.anneeCode, sortable: true },
    {
      id: "statut",
      header: t("statut"),
      accessor: (d) => texte(STATUTS[d.statut].libelle),
      cell: (d) => (
        <Badge variant={STATUTS[d.statut].variant} size="sm">
          {texte(STATUTS[d.statut].libelle)}
        </Badge>
      ),
      filterable: true,
    },
    {
      id: "pre",
      header: t("preDeliberation"),
      accessor: (d) => d.datePreDeliberation ?? "",
      cell: (d) =>
        d.datePreDeliberation ? formaterDateHeure(`${d.datePreDeliberation}Z`, fuseau) : "—",
      sortable: true,
    },
    {
      id: "cloture",
      header: t("cloture2"),
      accessor: (d) => d.dateCloture ?? "",
      cell: (d) => (d.dateCloture ? formaterDateHeure(`${d.dateCloture}Z`, fuseau) : "—"),
    },
    {
      id: "role",
      header: t("votreRole"),
      accessor: (d) => {
        const q = qualite(d);
        return q ? texte(QUALITES[q]) : "";
      },
      cell: (d) => {
        const q = qualite(d);
        return q ? texte(QUALITES[q]) : <span className="text-fg-tertiary">—</span>;
      },
    },
  ];
  return (
    <DataGrid<DeliberationVue>
      data={deliberations}
      columns={colonnes}
      getRowId={(d) => String(d.id)}
      onRowClick={(d) => router.push(cheminDeliberation(d.id))}
      emptyTitle={t("aucuneDeliberation")}
      emptyDescription={t("vousVerrezIciDeliberations")}
    />
  );
}
