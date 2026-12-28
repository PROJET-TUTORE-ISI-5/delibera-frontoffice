"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useTexte, useTraducteurLibre } from "@/i18n/texte";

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
  const texte = useTexte();
  const tl = useTraducteurLibre();
  const t = useTranslations("regles.ecrans");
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
    () => filtrerJeux(tl, deLAnnee, statut, recherche),
    [tl, deLAnnee, statut, recherche],
  );
  const nombres = useMemo(() => compterParStatut(deLAnnee), [deLAnnee]);

  const colonnes: DataGridColumn<JeuParametresVue>[] = [
    {
      id: "portee",
      header: t("portee"),
      accessor: (j) => porteeJeu(tl, j),
      cell: (j) => (
        <Link
          href={routeJeuParametres(j.id)}
          className="rounded-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {porteeJeu(tl, j)}
        </Link>
      ),
    },
    { id: "annee", header: t("annee"), accessor: (j) => j.annee.code, sortable: false },
    {
      id: "version",
      header: t("version"),
      accessor: (j) => j.version,
      sortable: false,
      cell: (j) => <span className="tabular-nums">v{j.version}</span>,
    },
    {
      id: "note-validation",
      header: t("noteValidation"),
      accessor: (j) => j.noteValidation,
      numeric: true,
      cell: (j) => formaterSur20(tl, j.noteValidation),
    },
    {
      id: "note-eliminatoire",
      header: t("noteEliminatoire"),
      accessor: (j) => j.noteEliminatoire,
      numeric: true,
      cell: (j) => formaterSur20(tl, j.noteEliminatoire),
    },
    {
      id: "delai",
      header: t("delaiReclamation"),
      accessor: (j) => j.delaiReclamationJours,
      numeric: true,
      cell: (j) => t("jours", { n: j.delaiReclamationJours }),
    },
    { id: "appliques", header: t("applique"), accessor: niveauxAppliques, sortable: false },
    {
      id: "statut",
      header: t("statut"),
      accessor: (j) => texte(STATUT_JEU[j.statut].libelle),
      cell: (j) => (
        <Badge variant={STATUT_JEU[j.statut].variante}>{texte(STATUT_JEU[j.statut].libelle)}</Badge>
      ),
    },
    {
      id: "action",
      header: <span className="sr-only">{t("action")}</span>,
      accessor: () => null,
      sortable: false,
      cell: (j) => (
        <Link
          href={routeJeuParametres(j.id)}
          aria-label={t("jeuVersion", {
            actionVersion: texte(actionVersion(j, true)),
            porteeJeu: porteeJeu(tl, j),
            version: j.version,
          })}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-fg-primary outline-none hover:underline focus-visible:shadow-(--shadow-focus)"
        >
          {texte(actionVersion(j, true))}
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
          aria-label={t("statutJeuxParametres")}
        >
          {FILTRES.map((f) => (
            <ToggleGroupItem key={f} value={f}>
              {f === "TOUS" ? t("tous") : texte(STATUT_JEU[f].pluriel)} ({nombres[f]})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={anneeId} onValueChange={setAnneeId}>
            <SelectTrigger className="w-52" aria-label={t("anneeAcademique")}>
              <SelectValue placeholder={t("choisirAnnee")} />
            </SelectTrigger>
            <SelectContent>
              {annees.map((a) => (
                <SelectItem key={a.id} value={String(a.id)}>
                  {t("anneeCode", { code: a.code })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FilterSearch
            value={recherche}
            onValueChange={setRecherche}
            placeholder={t("porteeOuVersion")}
          />
        </div>
      </FilterBar>

      <Alert variant="info">
        <AlertTitle>{t("jeuPlusPrecisApplique")}</AlertTitle>
        <AlertDescription>{t("colonneAppliqueDonneNiveaux")}</AlertDescription>
      </Alert>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(j) => String(j.id)}
        pageSize={50}
        emptyTitle={deLAnnee.length === 0 ? t("aucunJeuParametres") : t("aucunJeu")}
        emptyDescription={
          deLAnnee.length === 0 ? t("creezJeuEcoleEntiere") : t("aucunJeuCorrespondCes")
        }
      />
      <p className="text-xs text-fg-tertiary">{t("seulJeuActifPortee")}</p>
    </div>
  );
}
