"use client";

import { Archive, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFormatage } from "@/i18n/formatage";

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

import { cheminDeliberation } from "../libelles";
import {
  filtrer,
  type FiltresPrecedentes,
  groupesParAnnee,
  type LignePrecedente,
  SANS_FILTRE,
  valeurs,
} from "../precedentes";

const POURCENT = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Délibérations clôturées, par année, en lecture seule ; « Consulter » ouvre le tableau de bord. */
export function EcranDeliberationsPrecedentes({
  lignes,
  fuseau,
}: {
  lignes: LignePrecedente[];
  fuseau: string;
}) {
  const { formaterDate } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const NOMBRE = new Intl.NumberFormat(useLocale());
  const [filtres, setFiltres] = useState<FiltresPrecedentes>(SANS_FILTRE);
  const [repliees, setRepliees] = useState<ReadonlySet<string>>(new Set());
  const visibles = useMemo(() => filtrer(lignes, filtres), [lignes, filtres]);
  const groupes = groupesParAnnee(visibles);
  const choix = (cle: keyof FiltresPrecedentes) => (v: string) =>
    setFiltres((f) => ({ ...f, [cle]: v }));
  const options = (liste: string[]) => liste.map((v) => ({ value: v, label: v }));
  const basculer = (annee: string) =>
    setRepliees((r) => {
      const suivant = new Set(r);
      if (suivant.has(annee)) suivant.delete(annee);
      else suivant.add(annee);
      return suivant;
    });

  if (lignes.length === 0) {
    return (
      <EmptyState
        icon={<Archive />}
        title={t("aucuneDeliberationCloturee")}
        description={t("deliberationsApparaissentIciLeur")}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <FilterBar>
        <SelectMenu
          label={t("annee")}
          allLabel={t("toutes")}
          value={filtres.annee}
          onValueChange={choix("annee")}
          options={options(valeurs(lignes.map((l) => l.deliberation.anneeCode)).reverse())}
        />
        <SelectMenu
          label={t("cycle")}
          allLabel={t("tous")}
          value={filtres.cycle}
          onValueChange={choix("cycle")}
          options={options(valeurs(lignes.map((l) => l.deliberation.cycleLibelle)))}
        />
        <SelectMenu
          label={t("presidentJury")}
          allLabel={t("tous")}
          value={filtres.president}
          onValueChange={choix("president")}
          options={options(valeurs(lignes.map((l) => l.president)))}
        />
        <FilterSearch
          value={filtres.recherche}
          onValueChange={choix("recherche")}
          placeholder={t("niveauOuPresident")}
        />
      </FilterBar>
      <Alert>
        <AlertTitle>{t("consultationLectureSeule")}</AlertTitle>
        <AlertDescription>{t("decisionsMotifsPvVersions")}</AlertDescription>
      </Alert>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("deliberation")}</TableHead>
            <TableHead>{t("cloture2")}</TableHead>
            <TableHead>{t("presidentJury")}</TableHead>
            <TableHead className="text-right">{t("deliberes")}</TableHead>
            <TableHead className="text-right">{t("admis")}</TableHead>
            <TableHead>{t("publication")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("action")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groupes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="py-8 text-center text-fg-tertiary">
                {t("aucuneDeliberationCorrespondFiltres")}
              </TableCell>
            </TableRow>
          ) : null}
          {groupes.map((g) => {
            const repliee = repliees.has(g.annee);
            return (
              <Fragment key={g.annee}>
                <TableRow className="bg-bg-inset hover:bg-bg-inset">
                  <TableCell colSpan={7}>
                    <button
                      type="button"
                      onClick={() => basculer(g.annee)}
                      aria-expanded={!repliee}
                      className="flex items-center gap-2 text-sm"
                    >
                      {repliee ? (
                        <ChevronRight className="size-4" aria-hidden />
                      ) : (
                        <ChevronDown className="size-4" aria-hidden />
                      )}
                      <span className="font-medium text-fg-primary">{g.annee}</span>
                      <span className="text-xs text-fg-tertiary">
                        {t("deliberationsCloturees", { n: g.lignes.length })}
                        {g.deliberes !== null
                          ? t("etudiantsDeliberes", { deliberes: NOMBRE.format(g.deliberes) })
                          : ""}
                      </span>
                    </button>
                  </TableCell>
                </TableRow>
                {repliee
                  ? null
                  : g.lignes.map(({ deliberation: d, president, chiffres }) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">
                          {d.niveauCode} · {d.cycleLibelle}
                        </TableCell>
                        <TableCell>
                          {d.dateCloture ? formaterDate(`${d.dateCloture}Z`, fuseau) : "—"}
                        </TableCell>
                        <TableCell>{president ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {chiffres ? NOMBRE.format(chiffres.deliberes) : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {chiffres
                            ? `${NOMBRE.format(chiffres.admis)} · ${
                                chiffres.tauxAdmission === null
                                  ? "—"
                                  : `${POURCENT.format(chiffres.tauxAdmission)} %`
                              }`
                            : "—"}
                        </TableCell>
                        <TableCell>
                          {d.datePublication ? (
                            <Badge variant="green" size="sm">
                              {t("publieeLe", { date: formaterDate(d.datePublication, fuseau) })}
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="sm">
                              {t("nonPubliee")}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={cheminDeliberation(d.id)}
                            className={buttonVariants({ variant: "ghost", size: "sm" })}
                            aria-label={t("consulterDeliberation", {
                              niveauCode: d.niveauCode,
                              anneeCode: d.anneeCode,
                            })}
                          >
                            {t("consulter")}
                            <ChevronRight aria-hidden />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-xs text-fg-tertiary">
        {t("clotureesSur", { n: visibles.length, total: lignes.length })}
        {lignes.some((l) => !l.chiffres) ? t("deliberesAdmisAffichesAvec") : ""}
      </p>
    </div>
  );
}
