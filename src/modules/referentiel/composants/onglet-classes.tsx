"use client";

import { CalendarRange, Pencil, Plus } from "lucide-react";
import { useMemo } from "react";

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
  const affichees = useMemo(
    () => classesAffichees(classes, niveaux, niveauId),
    [classes, niveaux, niveauId],
  );

  if (!anneeChoisie) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title="Aucune année académique"
        description="Les classes appartiennent à une année : créez-la d’abord dans l’onglet « Années »."
      />
    );
  }

  const modifiable = anneeModifiable(anneeChoisie);
  const colonnes: DataGridColumn<ClasseVue>[] = [
    {
      id: "libelle",
      header: "Classe",
      accessor: (c) => c.libelle,
      cell: (c) => <span className="font-medium text-fg-primary">{c.libelle}</span>,
      filterable: true,
    },
    { id: "niveau", header: "Niveau", accessor: (c) => c.niveau.libelle },
    {
      id: "filiere",
      header: "Filière",
      accessor: (c) => c.filiere.libelle,
      cell: (c) => (
        <span>
          {c.filiere.libelle} <span className="text-fg-tertiary">({c.filiere.code})</span>
        </span>
      ),
    },
    {
      id: "specialite",
      header: "Spécialité",
      accessor: (c) => c.specialite?.libelle ?? "",
      cell: (c) =>
        c.specialite ? (
          c.specialite.libelle
        ) : (
          <span className="text-fg-tertiary">Toute la filière</span>
        ),
    },
  ];
  if (modifiable) {
    colonnes.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      sortable: false,
      accessor: () => null,
      cell: (c) => (
        <Button
          variant="ghost"
          size="xs"
          aria-label={`Modifier la classe ${c.libelle}`}
          onClick={() => onModifierClasse(c)}
        >
          <Pencil />
          Modifier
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
            Nouvelle classe
          </Button>
        ) : null}
      </div>
      {!modifiable ? (
        <Alert variant="warning">
          <AlertDescription>
            Année {anneeChoisie.code} {STATUT_ANNEE[anneeChoisie.statut].libelle.toLowerCase()} :
            ses classes ne changent plus.
          </AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardContent>
          <DataGrid
            data={affichees}
            columns={colonnes}
            getRowId={(c) => String(c.id)}
            emptyTitle="Aucune classe"
            emptyDescription={
              modifiable
                ? "Créez les classes de l’année (Ing 1 A, Ing 3 ISI…)."
                : "Cette année n’a pas de classe pour ce niveau."
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
