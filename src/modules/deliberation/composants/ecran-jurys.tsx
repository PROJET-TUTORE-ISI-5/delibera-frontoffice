"use client";

import { ChevronRight, Gavel } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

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

const ONGLETS: OngletJurys[] = ["TOUTES", "A_COMPLETER", "COMPLETS", "FIGES"];

const normaliser = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** M7 – CU17 : jury de chaque délibération ; l'action ouvre la page du jury. */
export function EcranJurys({ deliberations }: { deliberations: DeliberationVue[] }) {
  const texte = useTexte();
  const tx = useTranslations("deliberation.ecrans");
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
        title={tx("aucuneDeliberation")}
        description={tx("creezDeliberationConstituerSon")}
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
          aria-label={tx("etatJury")}
        >
          {ONGLETS.map((valeur) => ({ valeur, libelle: tx(`ongletsJurys.${valeur}`) })).map((o) => (
            <ToggleGroupItem key={o.valeur} value={o.valeur}>
              {o.libelle} ({dansAnnee.filter(({ etat }) => dansOnglet(etat, o.valeur)).length})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterBar>
          <SelectMenu
            label={tx("annee")}
            allLabel={tx("toutes")}
            value={annee}
            onValueChange={setAnnee}
            options={annees.map((a) => ({ value: a, label: a }))}
          />
          <FilterSearch
            value={recherche}
            onValueChange={setRecherche}
            placeholder={tx("deliberationOuMembre")}
          />
        </FilterBar>
      </div>
      <Alert>
        <AlertTitle>{tx("droitsJuryValentDeliberation")}</AlertTitle>
        <AlertDescription>{tx("droitsJuryDetail")}</AlertDescription>
      </Alert>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx("deliberation")}</TableHead>
            <TableHead>{tx("statut")}</TableHead>
            <TableHead>{tx("president")}</TableHead>
            <TableHead className="text-right">{tx("membres")}</TableHead>
            <TableHead>{tx("jury")}</TableHead>
            <TableHead>
              <span className="sr-only">{tx("action")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibles.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-fg-tertiary">
                {tx("aucuneDeliberationCorrespondFiltres")}
              </TableCell>
            </TableRow>
          ) : null}
          {visibles.map(({ d, etat }) => {
            const president = d.jury.find((m) => m.qualite === "PRESIDENT");
            const action = texte(actionJury(etat));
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
                    {texte(STATUTS[d.statut].libelle)}
                  </Badge>
                </TableCell>
                <TableCell>{president?.nomComplet ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.jury.filter((m) => m.qualite === "MEMBRE").length}
                </TableCell>
                <TableCell>
                  <Badge variant={ETATS_JURY[etat].variant} size="sm">
                    {texte(libelleEtatJury(etat, d))}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`${cheminDeliberation(d.id)}/jury`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    aria-label={tx("actionJuryDe", {
                      action,
                      niveau: d.niveauCode,
                      annee: d.anneeCode,
                    })}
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
        {tx("juryAffichees", { n: visibles.length, total: deliberations.length })}
      </p>
    </div>
  );
}
