"use client";

import { ChevronRight, Gavel } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { SelectMenu } from "@/components/ui/select-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import {
  actionJury,
  dansOnglet,
  ETATS_JURY,
  etatJury,
  libelleEtatJury,
  type OngletJurys,
} from "../jurys";
import { cheminDeliberation, STATUTS } from "../libelles";
import type { DeliberationVue } from "../types";

const ONGLETS: { valeur: OngletJurys; libelle: string }[] = [
  { valeur: "TOUTES", libelle: "Toutes" },
  { valeur: "A_COMPLETER", libelle: "À compléter" },
  { valeur: "COMPLETS", libelle: "Complets" },
  { valeur: "FIGES", libelle: "Figés" },
];

const normaliser = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** M7 – CU17 : jury de chaque délibération ; l'action ouvre la page du jury. */
export function EcranJurys({ deliberations }: { deliberations: DeliberationVue[] }) {
  const [onglet, setOnglet] = useState<OngletJurys>("TOUTES");
  const [annee, setAnnee] = useState("");
  const [recherche, setRecherche] = useState("");
  const lignes = useMemo(
    () => deliberations.map((d) => ({ d, etat: etatJury(d) })),
    [deliberations],
  );
  const annees = [...new Set(deliberations.map((d) => d.anneeCode))].sort((a, b) =>
    b.localeCompare(a),
  );
  const q = normaliser(recherche.trim());
  const dansAnnee = lignes.filter(({ d }) => !annee || d.anneeCode === annee);
  const visibles = dansAnnee.filter(
    ({ d, etat }) =>
      dansOnglet(etat, onglet) &&
      (!q ||
        normaliser(
          `${d.niveauCode} ${d.cycleLibelle} ${d.jury.map((m) => m.nomComplet ?? "").join(" ")}`,
        ).includes(q)),
  );

  if (deliberations.length === 0) {
    return (
      <EmptyState
        icon={<Gavel />}
        title="Aucune délibération"
        description="Créez une délibération pour constituer son jury."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          value={onglet}
          onValueChange={(v) => v && setOnglet(v as OngletJurys)}
          aria-label="État du jury"
        >
          {ONGLETS.map((o) => (
            <ToggleGroupItem key={o.valeur} value={o.valeur}>
              {o.libelle} ({dansAnnee.filter(({ etat }) => dansOnglet(etat, o.valeur)).length})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterBar>
          <SelectMenu
            label="Année"
            allLabel="Toutes"
            value={annee}
            onValueChange={setAnnee}
            options={annees.map((a) => ({ value: a, label: a }))}
          />
          <FilterSearch
            value={recherche}
            onValueChange={setRecherche}
            placeholder="Délibération ou membre"
          />
        </FilterBar>
      </div>
      <Alert>
        <AlertTitle>Les droits de jury ne valent que pour la délibération concernée</AlertTitle>
        <AlertDescription>
          Le président valide et clôture, signe le PV et autorise les réouvertures ; les membres
          consultent les dossiers et statuent. Chaque personne désignée reçoit un avis par courriel.
        </AlertDescription>
      </Alert>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Délibération</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Président</TableHead>
            <TableHead className="text-right">Membres</TableHead>
            <TableHead>Jury</TableHead>
            <TableHead>
              <span className="sr-only">Action</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibles.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-fg-tertiary">
                Aucune délibération ne correspond aux filtres.
              </TableCell>
            </TableRow>
          ) : null}
          {visibles.map(({ d, etat }) => {
            const president = d.jury.find((m) => m.qualite === "PRESIDENT");
            const action = actionJury(etat);
            return (
              <TableRow key={d.id}>
                <TableCell>
                  <span className="flex flex-col">
                    <span className="font-medium text-fg-primary">
                      {d.niveauCode} · {d.cycleLibelle}
                    </span>
                    <span className="text-xs text-fg-tertiary">{d.anneeCode}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={STATUTS[d.statut].variant} size="sm">
                    {STATUTS[d.statut].libelle}
                  </Badge>
                </TableCell>
                <TableCell>{president?.nomComplet ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.jury.filter((m) => m.qualite === "MEMBRE").length}
                </TableCell>
                <TableCell>
                  <Badge variant={ETATS_JURY[etat].variant} size="sm">
                    {libelleEtatJury(etat, d)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`${cheminDeliberation(d.id)}/jury`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    aria-label={`${action} le jury de ${d.niveauCode} · ${d.anneeCode}`}
                  >
                    {action}
                    <ChevronRight aria-hidden />
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-xs text-fg-tertiary">
        {visibles.length} délibération{visibles.length > 1 ? "s" : ""} affichée
        {visibles.length > 1 ? "s" : ""} sur {deliberations.length} · la composition se fige à la
        clôture
      </p>
    </div>
  );
}
