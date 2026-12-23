"use client";

import { MoreHorizontal, Plus, ShieldCheck, ShieldOff } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { PageHeader } from "@/components/ui/page-header";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formaterDate } from "@/lib/format";
import { routeFicheEcole } from "@/lib/routes";

import {
  compterParStatut,
  detailComptes,
  filtrerEcoles,
  STATUT_ECOLE,
  type FiltreStatut,
} from "../libelles";
import type { Ecole } from "../types";
import { ApercuLogo } from "./champ-logo";
import { DialogueNouvelleEcole } from "./dialogue-nouvelle-ecole";
import { DialogueReactivation } from "./dialogue-reactivation";
import { DialogueSuspension } from "./dialogue-suspension";

const FILTRES: { valeur: FiltreStatut; libelle: string }[] = [
  { valeur: "TOUTES", libelle: "Toutes" },
  { valeur: "ACTIVE", libelle: "Actives" },
  { valeur: "SUSPENDUE", libelle: "Suspendues" },
];

/**
 * CU15 – « Écoles clientes » (maquettes « Console de la plateforme ») : liste filtrable des écoles,
 * création en deux étapes, suspension avec motif et réactivation, accès à la fiche de chaque école.
 * Des volumes seulement (BNF13).
 */
export function EcranEcoles({ ecoles }: { ecoles: Ecole[] }) {
  const [statut, setStatut] = useState<FiltreStatut>("TOUTES");
  const [recherche, setRecherche] = useState("");
  const [creation, setCreation] = useState(false);
  const [aSuspendre, setASuspendre] = useState<Ecole | null>(null);
  const [aReactiver, setAReactiver] = useState<Ecole | null>(null);

  const visibles = useMemo(
    () => filtrerEcoles(ecoles, statut, recherche),
    [ecoles, statut, recherche],
  );
  const nombres = useMemo(() => compterParStatut(ecoles), [ecoles]);

  const colonnes: DataGridColumn<Ecole>[] = [
    {
      id: "ecole",
      header: "École",
      accessor: (e) => `${e.sigle} ${e.nom}`,
      cell: (e) => (
        <div className="flex min-w-0 items-center gap-3">
          <ApercuLogo logo={e.logo ?? false} sigle={e.sigle} ecoleId={e.id} className="size-8" />
          <div className="flex min-w-0 flex-col">
            <Link
              href={routeFicheEcole(e.id)}
              className="truncate rounded-sm text-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
            >
              {e.sigle} · {e.nom}
            </Link>
            <span className="truncate text-xs text-fg-tertiary">Code {e.code}</span>
          </div>
        </div>
      ),
    },
    {
      id: "statut",
      header: "Statut",
      accessor: (e) => STATUT_ECOLE[e.statut].libelle,
      cell: (e) => (
        <Badge variant={STATUT_ECOLE[e.statut].variante}>{STATUT_ECOLE[e.statut].libelle}</Badge>
      ),
    },
    {
      id: "adhesion",
      header: "Adhésion",
      accessor: (e) => e.dateAdhesion,
      // Date sans heure, déjà dans le fuseau de l'école : aucun décalage.
      cell: (e) => formaterDate(e.dateAdhesion, "UTC"),
    },
    {
      id: "double-authentification",
      header: "Double authentification",
      accessor: (e) => (e.doubleAuthentification ? 1 : 0),
      cell: (e) =>
        e.doubleAuthentification ? (
          <span className="inline-flex items-center gap-1 text-fg-secondary">
            <ShieldCheck className="size-3.5 text-status-success" aria-hidden />
            Exigée
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-fg-tertiary">
            <ShieldOff className="size-3.5" aria-hidden />
            Non exigée
          </span>
        ),
    },
    {
      id: "comptes",
      header: "Comptes",
      accessor: (e) => e.comptes?.total ?? -1,
      numeric: true,
      cell: (e) =>
        e.comptes ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help tabular-nums">{e.comptes.total}</span>
            </TooltipTrigger>
            <TooltipContent>{detailComptes(e.comptes)}</TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-fg-tertiary" aria-label="Nombre de comptes indisponible">
            —
          </span>
        ),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      accessor: () => null,
      sortable: false,
      cell: (e) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost-muted" size="xs" aria-label={`Actions sur l’école ${e.sigle}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={routeFicheEcole(e.id)}>Voir la fiche</Link>
            </DropdownMenuItem>
            {e.statut === "ACTIVE" ? (
              <DropdownMenuItem destructive onSelect={() => setASuspendre(e)}>
                Suspendre l’école
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setAReactiver(e)}>
                Réactiver l’école
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Écoles clientes"
        description="Chaque école est un client autonome de la plateforme : ses utilisateurs ne voient que ses données"
        actions={
          <Button variant="primary" onClick={() => setCreation(true)}>
            <Plus />
            Nouvelle école
          </Button>
        }
      />

      <FilterBar>
        <ToggleGroup
          type="single"
          variant="outline"
          value={statut}
          onValueChange={(v) => v && setStatut(v as FiltreStatut)}
          aria-label="Statut des écoles"
        >
          {FILTRES.map((f) => (
            <ToggleGroupItem key={f.valeur} value={f.valeur}>
              {f.libelle} ({nombres[f.valeur]})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSearch
          value={recherche}
          onValueChange={setRecherche}
          placeholder="Code, sigle ou nom…"
        />
      </FilterBar>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(e) => String(e.id)}
        emptyTitle={ecoles.length === 0 ? "Aucune école cliente" : "Aucune école"}
        emptyDescription={
          ecoles.length === 0
            ? "Créez la première école et son administrateur."
            : "Aucune école ne correspond à ces filtres."
        }
      />

      {creation ? <DialogueNouvelleEcole onFermer={() => setCreation(false)} /> : null}
      {aSuspendre ? (
        <DialogueSuspension ecole={aSuspendre} onFermer={() => setASuspendre(null)} />
      ) : null}
      {aReactiver ? (
        <DialogueReactivation ecole={aReactiver} onFermer={() => setAReactiver(null)} />
      ) : null}
    </>
  );
}
