"use client";

import { Pencil, Plus } from "lucide-react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";

import { filieresDuCycle, specialitesDes } from "../libelles";
import type { Cycle, FiliereVue, SpecialiteVue } from "../types";

/**
 * Filières du cycle ouvert dans l'onglet « Structure » (CU01, lot B) : niveaux couverts et
 * spécialités de chacune. Les formulaires sont ouverts par l'écran parent.
 */
export function FilieresDuCycle({
  cycle,
  filieres,
  specialites,
  onNouvelleFiliere,
  onModifierFiliere,
  onNouvelleSpecialite,
  onModifierSpecialite,
}: {
  cycle: Cycle;
  filieres: readonly FiliereVue[];
  specialites: readonly SpecialiteVue[];
  onNouvelleFiliere: () => void;
  onModifierFiliere: (filiere: FiliereVue) => void;
  onNouvelleSpecialite: (filiere: FiliereVue) => void;
  onModifierSpecialite: (specialite: SpecialiteVue) => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  const duCycle = useMemo(() => filieresDuCycle(filieres, cycle.id), [filieres, cycle.id]);

  const colonnes: DataGridColumn<FiliereVue>[] = [
    { id: "code", header: t("code"), accessor: (f) => f.code },
    {
      id: "libelle",
      header: t("libelle"),
      accessor: (f) => f.libelle,
      cell: (f) => <span className="font-medium text-fg-primary">{f.libelle}</span>,
    },
    {
      id: "niveaux",
      header: t("niveauxCouverts"),
      accessor: (f) => f.niveaux.map((n) => n.libelle).join(", "),
      cell: (f) => (
        <span className="flex flex-wrap gap-1">
          {f.niveaux.map((n) => (
            <Badge key={n.id} variant="blue">
              {n.libelle}
            </Badge>
          ))}
        </span>
      ),
    },
    {
      id: "specialites",
      header: t("specialites"),
      sortable: false,
      accessor: (f) =>
        specialitesDes(specialites, [f.id])
          .map((s) => s.code)
          .join(", "),
      cell: (f) => (
        <span className="flex flex-wrap items-center gap-1">
          {specialitesDes(specialites, [f.id]).map((s) => (
            <Button
              key={s.id}
              variant="soft"
              size="xs"
              title={t("modifierSpecialite2", { libelle: s.libelle })}
              onClick={() => onModifierSpecialite(s)}
            >
              {s.code}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="xs"
            aria-label={t("ajouterSpecialite", { libelle: f.libelle })}
            onClick={() => onNouvelleSpecialite(f)}
          >
            <Plus />
            {t("specialite")}
          </Button>
        </span>
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("actions")}</span>,
      sortable: false,
      accessor: () => null,
      cell: (f) => (
        <Button
          variant="ghost"
          size="xs"
          aria-label={t("modifierFiliere2", { libelle: f.libelle })}
          onClick={() => onModifierFiliere(f)}
        >
          <Pencil />
          {t("modifier")}
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("filieres")}</CardTitle>
        <CardDescription>
          {duCycle.length === 0
            ? t("aucuneFiliereDansCycle")
            : t("filieresDuCycle", { n: duCycle.length })}
        </CardDescription>
        <CardAction>
          <Button variant="secondary" size="sm" onClick={onNouvelleFiliere}>
            <Plus />
            {t("nouvelleFiliere")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DataGrid
          data={duCycle}
          columns={colonnes}
          getRowId={(f) => String(f.id)}
          emptyTitle={t("aucuneFiliere")}
          emptyDescription={t("creezFilieresCycleTronc")}
        />
      </CardContent>
    </Card>
  );
}
