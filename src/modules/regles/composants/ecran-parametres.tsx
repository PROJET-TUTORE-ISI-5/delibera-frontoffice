"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { routeJeuParametres } from "@/lib/routes";

import {
  actionVersion,
  compterParStatut,
  filtrerJeux,
  formaterSur20,
  niveauxAppliques,
  pluriel,
  porteeJeu,
  STATUT_JEU,
  type FiltreStatut,
} from "../libelles";
import type { JeuParametresVue, Reference } from "../types";

const FILTRES: FiltreStatut[] = ["TOUS", "ACTIVE", "BROUILLON", "ARCHIVEE"];

/**
 * CU13 – Liste des jeux de paramètres (maquette « Paramètres – jeux de paramètres ») : les jeux
 * d'une année, toutes versions comprises, avec les niveaux auxquels chacun s'applique (A2, calculé
 * par l'API).
 */
export function EcranParametres({
  jeux,
  annees,
  anneeParDefaut,
}: {
  jeux: JeuParametresVue[];
  /** Années de l'école, de la plus récente à la plus ancienne. */
  annees: Reference[];
  anneeParDefaut?: number;
}) {
  const [anneeId, setAnneeId] = useState(
    anneeParDefaut === undefined ? "" : String(anneeParDefaut),
  );
  const [statut, setStatut] = useState<FiltreStatut>("TOUS");
  const [recherche, setRecherche] = useState("");
  const deLAnnee = useMemo(
    () => jeux.filter((j) => String(j.annee.id) === anneeId),
    [jeux, anneeId],
  );
  const visibles = useMemo(
    () => filtrerJeux(deLAnnee, statut, recherche),
    [deLAnnee, statut, recherche],
  );
  const nombres = useMemo(() => compterParStatut(deLAnnee), [deLAnnee]);

  const colonnes: DataGridColumn<JeuParametresVue>[] = [
    {
      id: "portee",
      header: "Portée",
      accessor: porteeJeu,
      cell: (j) => (
        <Link
          href={routeJeuParametres(j.id)}
          className="rounded-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {porteeJeu(j)}
        </Link>
      ),
    },
    { id: "annee", header: "Année", accessor: (j) => j.annee.code, sortable: false },
    {
      id: "version",
      header: "Version",
      accessor: (j) => j.version,
      sortable: false,
      cell: (j) => <span className="tabular-nums">v{j.version}</span>,
    },
    {
      id: "note-validation",
      header: "Note de validation",
      accessor: (j) => j.noteValidation,
      numeric: true,
      cell: (j) => formaterSur20(j.noteValidation),
    },
    {
      id: "note-eliminatoire",
      header: "Note éliminatoire",
      accessor: (j) => j.noteEliminatoire,
      numeric: true,
      cell: (j) => formaterSur20(j.noteEliminatoire),
    },
    {
      id: "delai",
      header: "Délai de réclamation",
      accessor: (j) => j.delaiReclamationJours,
      numeric: true,
      cell: (j) => pluriel(j.delaiReclamationJours, "jour"),
    },
    { id: "appliques", header: "Appliqué à", accessor: niveauxAppliques, sortable: false },
    {
      id: "statut",
      header: "Statut",
      accessor: (j) => STATUT_JEU[j.statut].libelle,
      cell: (j) => (
        <Badge variant={STATUT_JEU[j.statut].variante}>{STATUT_JEU[j.statut].libelle}</Badge>
      ),
    },
    {
      id: "action",
      header: <span className="sr-only">Action</span>,
      accessor: () => null,
      sortable: false,
      cell: (j) => (
        <Link
          href={routeJeuParametres(j.id)}
          aria-label={`${actionVersion(j, true)} le jeu ${porteeJeu(j)}, version ${j.version}`}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {actionVersion(j, true)}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar>
        <ToggleGroup
          type="single"
          variant="outline"
          value={statut}
          onValueChange={(v) => v && setStatut(v as FiltreStatut)}
          aria-label="Statut des jeux de paramètres"
        >
          {FILTRES.map((f) => (
            <ToggleGroupItem key={f} value={f}>
              {f === "TOUS" ? "Tous" : STATUT_JEU[f].pluriel} ({nombres[f]})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={anneeId} onValueChange={setAnneeId}>
            <SelectTrigger className="w-52" aria-label="Année académique">
              <SelectValue placeholder="Choisir l’année" />
            </SelectTrigger>
            <SelectContent>
              {annees.map((a) => (
                <SelectItem key={a.id} value={String(a.id)}>
                  Année : {a.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FilterSearch
            value={recherche}
            onValueChange={setRecherche}
            placeholder="Portée ou version…"
          />
        </div>
      </FilterBar>

      <Alert variant="info">
        <AlertTitle>Le jeu le plus précis s’applique : niveau, puis cycle, puis école</AlertTitle>
        <AlertDescription>
          La colonne « Appliqué à » donne les niveaux que chaque jeu actif couvre. Un jeu déjà figé
          par une délibération ne se modifie plus : l’enregistrer crée une nouvelle version.
        </AlertDescription>
      </Alert>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(j) => String(j.id)}
        pageSize={50}
        emptyTitle={deLAnnee.length === 0 ? "Aucun jeu de paramètres" : "Aucun jeu"}
        emptyDescription={
          deLAnnee.length === 0
            ? "Créez le jeu de l’école entière, puis ceux des cycles ou niveaux qui en diffèrent."
            : "Aucun jeu ne correspond à ces filtres."
        }
      />
      <p className="text-xs text-fg-tertiary">Un seul jeu actif par portée et par année.</p>
    </div>
  );
}
