"use client";

import { BookOpen, CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { formaterCredits } from "@/lib/format";

import { supprimerMaquette } from "../actions";
import {
  anneeModifiable,
  formaterPourcentage,
  maquettesParSemestre,
  STATUT_ANNEE,
} from "../libelles";
import type { AnneeVue, MaquetteVue, Niveau, SemestreVue } from "../types";
import { FiltresAnneeNiveau } from "./filtres-annee-niveau";

/**
 * Onglet « Maquettes » (CU01, lot B) : la maquette d'un niveau pour l'année choisie, semestre par
 * semestre. Les crédits affichés sont ceux que l'API calcule. Une année clôturée ou archivée n'offre
 * plus ni ajout, ni modification, ni suppression.
 */
export function OngletMaquettes({
  annees,
  anneeChoisie,
  semestres,
  maquettes,
  niveaux,
  niveauId,
  onChoisirAnnee,
  onChoisirNiveau,
  onNouvelleMaquette,
  onModifierMaquette,
}: {
  annees: readonly AnneeVue[];
  anneeChoisie?: AnneeVue;
  /** Semestres et maquettes de l'année choisie. */
  semestres: readonly SemestreVue[];
  maquettes: readonly MaquetteVue[];
  niveaux: readonly Niveau[];
  niveauId?: number;
  onChoisirAnnee: (id: number) => void;
  onChoisirNiveau: (id: number | undefined) => void;
  onNouvelleMaquette: () => void;
  onModifierMaquette: (maquette: MaquetteVue) => void;
}) {
  const groupes = useMemo(
    () => (niveauId === undefined ? [] : maquettesParSemestre(semestres, maquettes, niveauId)),
    [semestres, maquettes, niveauId],
  );

  if (!anneeChoisie) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title="Aucune année académique"
        description="Une maquette est propre à une année : créez-la d’abord dans l’onglet « Années »."
      />
    );
  }

  const modifiable = anneeModifiable(anneeChoisie);
  const niveau = niveaux.find((n) => n.id === niveauId);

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
        />
        {modifiable && niveau && semestres.length > 0 ? (
          <Button variant="primary" size="sm" onClick={onNouvelleMaquette}>
            <Plus />
            Programmer une UE
          </Button>
        ) : null}
      </div>

      {!modifiable ? (
        <Alert variant="warning">
          <AlertDescription>
            Année {anneeChoisie.code} {STATUT_ANNEE[anneeChoisie.statut].libelle.toLowerCase()} : sa
            maquette ne change plus.
          </AlertDescription>
        </Alert>
      ) : null}

      {!niveau ? (
        <EmptyState
          icon={<BookOpen />}
          title="Choisissez un niveau"
          description="La maquette se lit niveau par niveau : UE programmées, enseignements et évaluations."
        />
      ) : semestres.length === 0 ? (
        <Alert variant="info">
          <AlertDescription>
            L’année {anneeChoisie.code} n’a pas encore de semestre : ajoutez-les dans l’onglet «
            Années » avant de programmer des UE.
          </AlertDescription>
        </Alert>
      ) : (
        groupes.map(({ semestre, maquettes: duSemestre }) => (
          <Card key={semestre.id}>
            <CardHeader>
              <CardTitle>{semestre.libelle}</CardTitle>
              <CardDescription>
                {niveau.libelle} ·{" "}
                {duSemestre.length === 0
                  ? "aucune UE programmée"
                  : `${duSemestre.length} UE programmée${duSemestre.length > 1 ? "s" : ""}`}
              </CardDescription>
              {modifiable ? (
                <CardAction>
                  <Button variant="ghost" size="sm" onClick={onNouvelleMaquette}>
                    <Plus />
                    UE
                  </Button>
                </CardAction>
              ) : null}
            </CardHeader>
            <CardContent>
              <TableMaquettes
                maquettes={duSemestre}
                modifiable={modifiable}
                onModifier={onModifierMaquette}
              />
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

function TableMaquettes({
  maquettes,
  modifiable,
  onModifier,
}: {
  maquettes: MaquetteVue[];
  modifiable: boolean;
  onModifier: (maquette: MaquetteVue) => void;
}) {
  const colonnes: DataGridColumn<MaquetteVue>[] = [
    {
      id: "ue",
      header: "UE",
      accessor: (m) => m.ue.code,
      cell: (m) => (
        <span className="flex flex-col">
          <span className="flex items-center gap-1.5 font-medium text-fg-primary">
            {m.ue.code}
            {m.obligatoire ? null : <Badge variant="violet">Optionnelle</Badge>}
          </span>
          <span className="text-xs text-fg-tertiary">{m.ue.libelle}</span>
        </span>
      ),
    },
    {
      id: "credits",
      header: "Crédits",
      numeric: true,
      accessor: (m) => m.credits,
      cell: (m) => formaterCredits(m.credits),
    },
    {
      id: "filieres",
      header: "Filières",
      accessor: (m) => m.filieres.map((f) => f.code).join(", "),
      cell: (m) => (
        <span className="flex flex-col">
          <span>{m.filieres.map((f) => f.code).join(", ")}</span>
          <span className="text-xs text-fg-tertiary">
            {m.specialites.length === 0
              ? "Toutes spécialités"
              : m.specialites.map((s) => s.code).join(", ")}
          </span>
        </span>
      ),
    },
    {
      id: "enseignements",
      header: "Enseignements et évaluations",
      sortable: false,
      accessor: (m) => m.enseignements.map((e) => e.ec.code).join(", "),
      cell: (m) => (
        <ul className="flex flex-col gap-1">
          {m.enseignements.map((e) => (
            <li key={e.id} className="text-xs">
              <span className="font-medium text-fg-primary">{e.ec.code}</span>{" "}
              <span className="text-fg-tertiary">· {formaterCredits(e.credits)} ·</span>{" "}
              {e.typesEvaluation
                .map((t) => `${t.nature} ${formaterPourcentage(t.pourcentage)}`)
                .join(", ")}
            </li>
          ))}
        </ul>
      ),
    },
  ];
  if (modifiable) {
    colonnes.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      sortable: false,
      accessor: () => null,
      cell: (m) => <ActionsMaquette maquette={m} onModifier={() => onModifier(m)} />,
    });
  }

  return (
    <DataGrid
      data={maquettes}
      columns={colonnes}
      getRowId={(m) => String(m.id)}
      emptyTitle="Aucune UE programmée"
      emptyDescription="Programmez les UE de ce semestre pour ce niveau."
    />
  );
}

function ActionsMaquette({
  maquette,
  onModifier,
}: {
  maquette: MaquetteVue;
  onModifier: () => void;
}) {
  const [enCours, demarrer] = useTransition();

  function supprimer() {
    demarrer(async () => {
      const resultat = await supprimerMaquette(maquette.id);
      if (resultat.ok) toast.success(`UE ${maquette.ue.code} retirée de la maquette`);
      else toast.error(resultat.message);
    });
  }

  return (
    <span className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="xs"
        aria-label={`Modifier l’UE programmée ${maquette.ue.code}`}
        onClick={onModifier}
      >
        <Pencil />
        Modifier
      </Button>
      <ConfirmButton
        variant="destructive"
        size="xs"
        loading={enCours}
        aria-label={`Retirer l’UE ${maquette.ue.code} de la maquette`}
        title={`Retirer ${maquette.ue.code} de la maquette ?`}
        description={`L’UE, ses enseignements et leurs types d’évaluation sont retirés de la maquette ${maquette.semestre.anneeCode}. L’UE reste au catalogue.`}
        confirmLabel="Retirer"
        onConfirm={supprimer}
      >
        <Trash2 />
      </ConfirmButton>
    </span>
  );
}
