"use client";

import { CalendarRange, Pencil, Plus } from "lucide-react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { EmptyState } from "@/components/ui/empty-state";

import { anneeModifiable, classesAffichees, STATUT_ANNEE } from "../libelles";
import type { AnneeVue, ClasseVue, Niveau } from "../types";
import { FiltresAnneeNiveau } from "./filtres-annee-niveau";

/**
 * Onglet « Classes » (CU01, lot B) : les classes de l'année choisie, filtrées par niveau. Une année
 * clôturée ou archivée n'offre plus ni création, ni modification.
 */
export function OngletClasses({
  annees,
  anneeChoisie,
  classes,
  niveaux,
  niveauId,
  onChoisirAnnee,
  onChoisirNiveau,
  onNouvelleClasse,
  onModifierClasse,
}: {
  annees: readonly AnneeVue[];
  anneeChoisie?: AnneeVue;
  /** Classes de l'année choisie. */
  classes: readonly ClasseVue[];
  niveaux: readonly Niveau[];
  niveauId?: number;
  onChoisirAnnee: (id: number) => void;
  onChoisirNiveau: (id: number | undefined) => void;
  onNouvelleClasse: () => void;
  onModifierClasse: (classe: ClasseVue) => void;
}) {
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const affichees = useMemo(
    () => classesAffichees(classes, niveaux, niveauId),
    [classes, niveaux, niveauId],
  );

  if (!anneeChoisie) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title={t("aucuneAnneeAcademique")}
        description={t("classesAppartiennentAnneeCreez")}
      />
    );
  }

  const modifiable = anneeModifiable(anneeChoisie);
  const colonnes: DataGridColumn<ClasseVue>[] = [
    {
      id: "libelle",
      header: t("classe"),
      accessor: (c) => c.libelle,
      cell: (c) => <span className="font-medium text-fg-primary">{c.libelle}</span>,
      filterable: true,
    },
    { id: "niveau", header: t("niveau"), accessor: (c) => c.niveau.libelle },
    {
      id: "filiere",
      header: t("filiere"),
      accessor: (c) => c.filiere.libelle,
      cell: (c) => (
        <span>
          {c.filiere.libelle} <span className="text-fg-tertiary">({c.filiere.code})</span>
        </span>
      ),
    },
    {
      id: "specialite",
      header: t("specialite"),
      accessor: (c) => c.specialite?.libelle ?? "",
      cell: (c) =>
        c.specialite ? (
          c.specialite.libelle
        ) : (
          <span className="text-fg-tertiary">{t("touteFiliere")}</span>
        ),
    },
  ];
  if (modifiable) {
    colonnes.push({
      id: "actions",
      header: <span className="sr-only">{t("actions")}</span>,
      sortable: false,
      accessor: () => null,
      cell: (c) => (
        <Button
          variant="ghost"
          size="xs"
          aria-label={t("modifierClasse2", { libelle: c.libelle })}
          onClick={() => onModifierClasse(c)}
        >
          <Pencil />
          {t("modifier")}
        </Button>
      ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FiltresAnneeNiveau
          annees={annees}
          anneeId={anneeChoisie.id}
          onChoisirAnnee={onChoisirAnnee}
          niveaux={niveaux}
          niveauId={niveauId}
          onChoisirNiveau={onChoisirNiveau}
          tousLesNiveaux
        />
        {modifiable ? (
          <Button variant="primary" size="sm" onClick={onNouvelleClasse}>
            <Plus />
            {t("nouvelleClasse")}
          </Button>
        ) : null}
      </div>
      {!modifiable ? (
        <Alert variant="warning">
          <AlertDescription>
            {t("classesNeChangentPlus", {
              code: anneeChoisie.code,
              statut: texte(STATUT_ANNEE[anneeChoisie.statut].libelle).toLowerCase(),
            })}
          </AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardContent>
          <DataGrid
            data={affichees}
            columns={colonnes}
            getRowId={(c) => String(c.id)}
            emptyTitle={t("aucuneClasse")}
            emptyDescription={modifiable ? t("creezClassesAnneeIng") : t("anneeClasseNiveau")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
