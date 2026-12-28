"use client";

import { ArrowRight, GraduationCap, Layers, Pencil, Plus } from "lucide-react";
import { Fragment, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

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
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

import { libelleSuivant, niveauxDuCycle, parcoursDuCycle } from "../libelles";
import type { Cycle, FiliereVue, Niveau, SpecialiteVue } from "../types";
import { FilieresDuCycle } from "./filieres-du-cycle";

/**
 * Onglet « Structure » (CU01) : les cycles de l'école à gauche ; à droite, les niveaux du cycle
 * choisi avec les parcours que dessine la chaîne des niveaux suivants (lot A), puis ses filières,
 * leurs niveaux couverts et leurs spécialités (lot B). Les formulaires sont ouverts par l'écran
 * parent.
 */
export function OngletStructure({
  cycles,
  niveaux,
  cycleChoisi,
  onChoisirCycle,
  onNouveauCycle,
  onModifierCycle,
  onNouveauNiveau,
  onModifierNiveau,
  filieres,
  specialites,
  onNouvelleFiliere,
  onModifierFiliere,
  onNouvelleSpecialite,
  onModifierSpecialite,
}: {
  cycles: readonly Cycle[];
  niveaux: readonly Niveau[];
  cycleChoisi?: Cycle;
  onChoisirCycle: (id: number) => void;
  onNouveauCycle: () => void;
  onModifierCycle: (cycle: Cycle) => void;
  onNouveauNiveau: () => void;
  onModifierNiveau: (niveau: Niveau) => void;
  filieres: readonly FiliereVue[];
  specialites: readonly SpecialiteVue[];
  onNouvelleFiliere: () => void;
  onModifierFiliere: (filiere: FiliereVue) => void;
  onNouvelleSpecialite: (filiere: FiliereVue) => void;
  onModifierSpecialite: (specialite: SpecialiteVue) => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  if (cycles.length === 0) {
    return (
      <EmptyState
        icon={<Layers />}
        title={t("aucunCycle")}
        description={t("commencezCreerCyclesEcole")}
        action={
          <Button variant="primary" onClick={onNouveauCycle}>
            <Plus />
            {t("creerPremierCycle")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label={t("cyclesEcole")}>
        <ul className="flex flex-col gap-2">
          {cycles.map((c) => (
            <li key={c.id}>
              <CarteCycle
                cycle={c}
                nombreNiveaux={niveaux.filter((n) => n.cycleId === c.id).length}
                actif={c.id === cycleChoisi?.id}
                onClick={() => onChoisirCycle(c.id)}
              />
            </li>
          ))}
        </ul>
      </nav>

      {cycleChoisi ? (
        <div className="flex min-w-0 flex-col gap-4">
          <NiveauxDuCycle
            cycle={cycleChoisi}
            niveaux={niveaux}
            onModifierCycle={() => onModifierCycle(cycleChoisi)}
            onNouveauNiveau={onNouveauNiveau}
            onModifierNiveau={onModifierNiveau}
          />
          <FilieresDuCycle
            cycle={cycleChoisi}
            filieres={filieres}
            specialites={specialites}
            onNouvelleFiliere={onNouvelleFiliere}
            onModifierFiliere={onModifierFiliere}
            onNouvelleSpecialite={onNouvelleSpecialite}
            onModifierSpecialite={onModifierSpecialite}
          />
        </div>
      ) : null}
    </div>
  );
}

function NiveauxDuCycle({
  cycle,
  niveaux,
  onModifierCycle,
  onNouveauNiveau,
  onModifierNiveau,
}: {
  cycle: Cycle;
  niveaux: readonly Niveau[];
  onModifierCycle: () => void;
  onNouveauNiveau: () => void;
  onModifierNiveau: (niveau: Niveau) => void;
}) {
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const duCycle = useMemo(() => niveauxDuCycle(niveaux, cycle.id), [niveaux, cycle.id]);
  const parcours = useMemo(() => parcoursDuCycle(niveaux, cycle.id), [niveaux, cycle.id]);

  const colonnes: DataGridColumn<Niveau>[] = [
    { id: "numero", header: t("numeroCourt"), accessor: (n) => n.numero, numeric: true },
    { id: "code", header: t("code"), accessor: (n) => n.code },
    {
      id: "libelle",
      header: t("libelle"),
      accessor: (n) => n.libelle,
      cell: (n) => <span className="font-medium text-fg-primary">{n.libelle}</span>,
    },
    {
      id: "diplomant",
      header: t("diplomant"),
      accessor: (n) => (n.diplomant ? 1 : 0),
      cell: (n) =>
        n.diplomant ? (
          <Badge variant="green">{t("diplomant2")}</Badge>
        ) : (
          <span className="text-fg-tertiary">{t("non")}</span>
        ),
    },
    {
      id: "suivant",
      header: t("niveauSuivant"),
      accessor: (n) => texte(libelleSuivant(n, niveaux)),
      cell: (n) => (
        <span className={cn(n.niveauSuivantId === null && "text-fg-tertiary")}>
          {texte(libelleSuivant(n, niveaux))}
        </span>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {cycle.libelle} <span className="font-normal text-fg-tertiary">· {cycle.code}</span>
        </CardTitle>
        <CardDescription>
          {duCycle.length === 0
            ? t("aucunNiveauInstant")
            : `${duCycle.length} niveau${duCycle.length > 1 ? "x" : ""} · cliquez sur un niveau pour le modifier`}
        </CardDescription>
        <CardAction className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onModifierCycle}>
            <Pencil />
            {t("modifierCycle")}
          </Button>
          <Button variant="primary" size="sm" onClick={onNouveauNiveau}>
            <Plus />
            {t("nouveauNiveau")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {parcours.length > 0 ? (
          <section aria-label={t("parcoursCycle")} className="flex flex-col gap-1.5">
            {parcours.map((etapes) => (
              <ol
                key={etapes[0]!.id}
                className="flex flex-wrap items-center gap-1.5 text-sm text-fg-secondary"
              >
                {etapes.map((e, i) => (
                  <Fragment key={e.id}>
                    {i > 0 ? (
                      <ArrowRight aria-hidden className="size-3.5 text-fg-tertiary" />
                    ) : null}
                    <li className="flex items-center gap-1">
                      <span className={cn(e.autreCycle && "text-fg-tertiary")}>
                        {e.libelle}
                        {e.autreCycle ? ` (${e.autreCycle})` : ""}
                      </span>
                      {e.diplomant ? (
                        <GraduationCap
                          className="size-3.5 text-brand-blue"
                          aria-label={t("diplomantMin")}
                        />
                      ) : null}
                    </li>
                  </Fragment>
                ))}
              </ol>
            ))}
          </section>
        ) : null}
        <DataGrid
          data={duCycle}
          columns={colonnes}
          getRowId={(n) => String(n.id)}
          onRowClick={onModifierNiveau}
          emptyTitle={t("aucunNiveau")}
          emptyDescription={t("ajoutezPremierNiveauCycle")}
        />
      </CardContent>
    </Card>
  );
}

function CarteCycle({
  cycle,
  nombreNiveaux,
  actif,
  onClick,
}: {
  cycle: Cycle;
  nombreNiveaux: number;
  actif: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={actif ? "true" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:shadow-(--shadow-focus) focus-visible:outline-none",
        actif
          ? "border-brand-blue bg-brand-blue-soft"
          : "border-border-subtle bg-bg-surface shadow-(--shadow-card) hover:border-border-strong",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg border",
          actif
            ? "border-brand-blue/30 bg-bg-surface text-brand-blue"
            : "border-border-subtle text-fg-tertiary",
        )}
      >
        <Layers className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-fg-primary">{cycle.libelle}</span>
        <span className="truncate text-xs text-fg-tertiary">
          {cycle.code} · {nombreNiveaux} niveau{nombreNiveaux > 1 ? "x" : ""}
        </span>
      </span>
    </button>
  );
}
