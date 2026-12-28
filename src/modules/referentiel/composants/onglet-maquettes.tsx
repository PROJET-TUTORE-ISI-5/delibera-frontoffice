"use client";

import { BookOpen, CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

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
  const texte = useTexte();
  const tx = useTranslations("referentiel.ecrans");
  const groupes = useMemo(
    () => (niveauId === undefined ? [] : maquettesParSemestre(semestres, maquettes, niveauId)),
    [semestres, maquettes, niveauId],
  );

  if (!anneeChoisie) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title={tx("aucuneAnneeAcademique")}
        description={tx("maquettePropreAnneeCreez")}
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
            {tx("programmerUe")}
          </Button>
        ) : null}
      </div>

      {!modifiable ? (
        <Alert variant="warning">
          <AlertDescription>
            {tx("maquetteNeChangePlus", {
              code: anneeChoisie.code,
              statut: texte(STATUT_ANNEE[anneeChoisie.statut].libelle).toLowerCase(),
            })}
          </AlertDescription>
        </Alert>
      ) : null}

      {!niveau ? (
        <EmptyState
          icon={<BookOpen />}
          title={tx("choisissezNiveau")}
          description={tx("maquetteSeLitNiveau")}
        />
      ) : semestres.length === 0 ? (
        <Alert variant="info">
          <AlertDescription>{tx("sansSemestre", { code: anneeChoisie.code })}</AlertDescription>
        </Alert>
      ) : (
        groupes.map(({ semestre, maquettes: duSemestre }) => (
          <Card key={semestre.id}>
            <CardHeader>
              <CardTitle>{semestre.libelle}</CardTitle>
              <CardDescription>
                {niveau.libelle} ·{" "}
                {duSemestre.length === 0
                  ? tx("aucuneUeProgrammee2")
                  : tx("uesProgrammees", { n: duSemestre.length })}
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
  const langue = useLocale();
  const { formaterCredits } = useFormatage();
  const tx = useTranslations("referentiel.ecrans");
  const colonnes: DataGridColumn<MaquetteVue>[] = [
    {
      id: "ue",
      header: tx("ue"),
      accessor: (m) => m.ue.code,
      cell: (m) => (
        <span className="flex flex-col">
          <span className="flex items-center gap-1.5 font-medium text-fg-primary">
            {m.ue.code}
            {m.obligatoire ? null : <Badge variant="violet">{tx("optionnelle")}</Badge>}
          </span>
          <span className="text-xs text-fg-tertiary">{m.ue.libelle}</span>
        </span>
      ),
    },
    {
      id: "credits",
      header: tx("credits"),
      numeric: true,
      accessor: (m) => m.credits,
      cell: (m) => formaterCredits(m.credits),
    },
    {
      id: "filieres",
      header: tx("filieres"),
      accessor: (m) => m.filieres.map((f) => f.code).join(", "),
      cell: (m) => (
        <span className="flex flex-col">
          <span>{m.filieres.map((f) => f.code).join(", ")}</span>
          <span className="text-xs text-fg-tertiary">
            {m.specialites.length === 0
              ? tx("toutesSpecialites")
              : m.specialites.map((s) => s.code).join(", ")}
          </span>
        </span>
      ),
    },
    {
      id: "enseignements",
      header: tx("enseignementsEvaluations"),
      sortable: false,
      accessor: (m) => m.enseignements.map((e) => e.ec.code).join(", "),
      cell: (m) => (
        <ul className="flex flex-col gap-1">
          {m.enseignements.map((e) => (
            <li key={e.id} className="text-xs">
              <span className="font-medium text-fg-primary">{e.ec.code}</span>{" "}
              <span className="text-fg-tertiary">· {formaterCredits(e.credits)} ·</span>{" "}
              {e.typesEvaluation
                .map((t) => `${t.nature} ${formaterPourcentage(t.pourcentage, langue)}`)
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
      header: <span className="sr-only">{tx("actions")}</span>,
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
      emptyTitle={tx("aucuneUeProgrammee")}
      emptyDescription={tx("programmezUeSemestreNiveau")}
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
  const tx = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();

  function supprimer() {
    demarrer(async () => {
      const resultat = await supprimerMaquette(maquette.id);
      if (resultat.ok) toast.success(tx("ueRetireeMaquette", { code: maquette.ue.code }));
      else toast.error(resultat.message);
    });
  }

  return (
    <span className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="xs"
        aria-label={tx("modifierUeProgrammee2", { code: maquette.ue.code })}
        onClick={onModifier}
      >
        <Pencil />
        {tx("modifier")}
      </Button>
      <ConfirmButton
        variant="destructive"
        size="xs"
        loading={enCours}
        aria-label={tx("retirerUeMaquette", { code: maquette.ue.code })}
        title={tx("retirerMaquette", { code: maquette.ue.code })}
        description={tx("ueSesEnseignementsLeurs", { anneeCode: maquette.semestre.anneeCode })}
        confirmLabel={tx("retirer")}
        onConfirm={supprimer}
      >
        <Trash2 />
      </ConfirmButton>
    </span>
  );
}
