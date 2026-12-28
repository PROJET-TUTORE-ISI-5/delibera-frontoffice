"use client";

import { useMemo } from "react";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useTranslations } from "next-intl";

import { traduireConfig, useTexte } from "@/i18n/texte";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formaterDate } from "@/lib/format";

import { taux } from "../statistiques";
import type { SeuilStatistiques, StatistiquesJury } from "../types";
import { type FormatsStatistiques, useFormatsStatistiques } from "./format-statistiques";

/** Issue des cas à délibérer ; les admis après rattrapage comptent parmi les admis. */
const SERIES = {
  admis: { label: "ui.decisions.ADMIS", color: "var(--color-status-success)" },
  sousCondition: { label: "ui.decisions.SOUS_CONDITION", color: "var(--color-status-warning)" },
  bloque: { label: "ui.decisions.BLOQUE_POUR_DETTE", color: "var(--color-badge-violet)" },
  ajourne: { label: "ui.decisions.AJOURNE", color: "var(--color-status-danger)" },
  aDeliberer: { label: "ui.decisions.A_DELIBERER", color: "var(--color-chart-2)" },
} satisfies ChartConfig;
type Serie = keyof typeof SERIES;

/** « 45 » ou « 45 / 50 » : seuils distincts des règles figées. */
function valeurs(
  decimal: FormatsStatistiques["decimal"],
  seuils: SeuilStatistiques[],
  cle: keyof SeuilStatistiques,
): string {
  const distincts = [...new Set(seuils.map((s) => s[cle]).filter((v) => v !== null))];
  return distincts.length === 0 ? "—" : distincts.map((v) => decimal(v)).join(" / ");
}

/** Onglet « Décisions du jury » (maquette « Statistiques – décisions du jury », décision 0031). */
export function VueJury({ stats, fuseau }: { stats: StatistiquesJury; fuseau: string }) {
  const t = useTranslations("documents.ecrans");
  const texte = useTexte();
  const { NOMBRE, pourcent, decimal } = useFormatsStatistiques();
  const configSeries = useMemo(() => traduireConfig(texte, SERIES), [texte]);
  const plusieursAnnees = new Set(stats.casParNiveau.map((c) => c.annee)).size > 1;
  const barres = stats.casParNiveau
    .map((c) => {
      const r = c.repartition;
      return {
        libelle: plusieursAnnees ? `${c.niveau} · ${c.annee}` : c.niveau,
        admis: (r.ADMIS ?? 0) + (r.ADMIS_APRES_RATTRAPAGE ?? 0),
        sousCondition: r.SOUS_CONDITION ?? 0,
        bloque: r.BLOQUE_POUR_DETTE ?? 0,
        ajourne: r.AJOURNE ?? 0,
        aDeliberer: r.A_DELIBERER ?? 0,
      };
    })
    .filter((b) => b.admis + b.sousCondition + b.bloque + b.ajourne + b.aDeliberer > 0);
  const series = (Object.keys(SERIES) as Serie[]).filter((k) => barres.some((b) => b[k] > 0));
  const sansRelevement = stats.propositionsModifiees - stats.modifieesAvecRelevement;
  const natures = [
    { libelle: t("avecRelevementNoteEc"), n: stats.modifieesAvecRelevement },
    { libelle: t("sansRelevementNote"), n: sansRelevement },
  ];

  return (
    <>
      {stats.provisoire ? (
        <Alert variant="info">
          <AlertDescription>{t("chiffresProvisoiresMoinsDeliberation")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="brand"
          value={NOMBRE.format(stats.casADeliberer)}
          label={t("casDeliberer")}
          hint={t("deliberesStatuesSeance", {
            pourcent: pourcent(taux(stats.casADeliberer, stats.deliberes)),
          })}
        />
        <StatCard
          tone="success"
          value={NOMBRE.format(stats.propositionsConfirmees)}
          label={t("propositionsConfirmees")}
          hint={t("propositionsDefinitives", {
            pourcent: pourcent(taux(stats.propositionsConfirmees, stats.propositionsDefinitives)),
          })}
        />
        <StatCard
          tone="warning"
          value={NOMBRE.format(stats.propositionsModifiees)}
          label={t("propositionsModifiees")}
          hint={t("motifObligatoire")}
        />
        <StatCard
          value={NOMBRE.format(stats.relevements)}
          label={t("relevementsNoteEc")}
          hint={t("pourEtudiants", { n: stats.etudiantsReleves })}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{t("decisionsCasDeliberer")}</CardTitle>
            <CardDescription>{t("prochesSeuil", { n: stats.casADeliberer })}</CardDescription>
          </CardHeader>
          <CardContent>
            {barres.length === 0 ? (
              <p className="text-sm text-fg-tertiary">{t("aucunCasDeliberer")}</p>
            ) : (
              <>
                {/* La hauteur suit le nombre de délibérations ; ChartContainer garde son style. */}
                <div style={{ height: Math.max(160, barres.length * 36 + 80) }}>
                  <ChartContainer
                    config={configSeries}
                    className="aspect-auto h-full w-full"
                    aria-hidden
                  >
                    <BarChart data={barres} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid horizontal={false} />
                      <XAxis
                        type="number"
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="libelle"
                        tickLine={false}
                        axisLine={false}
                        width={96}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend
                        content={<ChartLegendContent />}
                        itemSorter={(item) => series.indexOf(item.dataKey as Serie)}
                      />
                      {series.map((k, i) => (
                        <Bar
                          key={k}
                          dataKey={k}
                          stackId="cas"
                          fill={`var(--color-${k})`}
                          radius={i === series.length - 1 ? [0, 4, 4, 0] : 0}
                        />
                      ))}
                    </BarChart>
                  </ChartContainer>
                </div>
                <table className="sr-only">
                  <caption>{t("decisionsCasDeliberer")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("deliberation")}</th>
                      {series.map((k) => (
                        <th key={k} scope="col">
                          {configSeries[k].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {barres.map((b) => (
                      <tr key={b.libelle}>
                        <th scope="row">{b.libelle}</th>
                        {series.map((k) => (
                          <td key={k}>{b[k]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("natureModifications")}</CardTitle>
            <CardDescription>
              {t("propositionsModifieesJury", { n: stats.propositionsModifiees })}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="flex flex-col gap-4" aria-label={t("natureModifications")}>
              {natures.map(({ libelle, n }) => {
                const p = taux(n, stats.propositionsModifiees);
                return (
                  <li key={libelle} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-fg-primary">{libelle}</span>
                      <span className="flex gap-4 tabular-nums">
                        <span className="font-medium text-fg-primary">{NOMBRE.format(n)}</span>
                        <span className="w-14 text-right text-fg-tertiary">{pourcent(p)}</span>
                      </span>
                    </div>
                    <Progress value={p ?? 0} tone="brand" aria-label={libelle} />
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-fg-tertiary">{t("chaqueModificationPorteMotif")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("seuilLimiteDeliberation")}</CardTitle>
          <CardDescription>{t("seuilsReglesFigeesCas")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("deliberation")}</TableHead>
                <TableHead>{t("presidentJury")}</TableHead>
                <TableHead className="text-right">{t("seuil")}</TableHead>
                <TableHead className="text-right">{t("seuilLimite")}</TableHead>
                <TableHead className="text-right">{t("casExamines")}</TableHead>
                <TableHead className="text-right">{t("admisJury")}</TableHead>
                <TableHead>{t("cloturee")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.deliberations.map((d) => (
                <TableRow key={d.deliberationId}>
                  <TableCell className="font-medium">
                    {d.niveau} · {d.annee}
                  </TableCell>
                  <TableCell>{d.president ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {valeurs(decimal, d.seuils, "seuil")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {valeurs(decimal, d.seuils, "seuilLimite")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{d.casExamines}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.admisParLeJury}</TableCell>
                  <TableCell className="text-fg-tertiary">
                    {d.dateCloture ? formaterDate(`${d.dateCloture}Z`, fuseau) : "en cours"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-3 text-xs text-fg-tertiary">
            {t("nDeliberations", { n: stats.deliberations.length })}
          </p>
        </CardContent>
      </Card>
    </>
  );
}
