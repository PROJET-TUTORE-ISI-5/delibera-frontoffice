"use client";

import { useMemo } from "react";

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { useTranslations } from "next-intl";

import { traduireConfig, useTexte } from "@/i18n/texte";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { DecisionBadge } from "@/components/ui/badge";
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
import type { EtatDecision } from "@/modules/deliberation/types";

import { taux } from "../statistiques";
import type { StatistiquesRattrapage } from "../types";
import { useFormatsStatistiques } from "./format-statistiques";

const SERIES = {
  avant: { label: "documents.ecrans.series.avant", color: "var(--color-chart-2)" },
  apres: { label: "documents.ecrans.series.apres", color: "var(--color-brand-blue)" },
} satisfies ChartConfig;

const ISSUE: { etat: EtatDecision; ton: "success" | "warning" | "danger" }[] = [
  { etat: "ADMIS_APRES_RATTRAPAGE", ton: "success" },
  { etat: "ADMIS", ton: "success" },
  { etat: "SOUS_CONDITION", ton: "warning" },
  { etat: "BLOQUE_POUR_DETTE", ton: "danger" },
  { etat: "AJOURNE", ton: "danger" },
  { etat: "A_DELIBERER", ton: "warning" },
];

/** UE affichées : les moins validées en session normale. */
const UES_AFFICHEES = 10;

/** Onglet « UE et rattrapage » (maquette « Statistiques – UE et rattrapage », décision 0031). */
export function VueRattrapage({ stats }: { stats: StatistiquesRattrapage }) {
  const t = useTranslations("documents.ecrans");
  const texte = useTexte();
  const { NOMBRE, pourcent, decimal } = useFormatsStatistiques();
  const configSeries = useMemo(() => traduireConfig(texte, SERIES), [texte]);
  const avecRattrapage = stats.parNiveau.filter((n) => n.etudiantsAuRattrapage > 0);
  const plusieursAnnees = new Set(stats.parNiveau.map((n) => n.annee)).size > 1;
  const barres = avecRattrapage.map((n) => ({
    libelle: plusieursAnnees ? `${n.niveau} · ${n.annee}` : n.niveau,
    avant: n.creditsAvant,
    apres: n.creditsApres,
  }));
  const seuils = [...new Set(avecRattrapage.map((n) => n.seuil))];
  const seuil = seuils.length === 1 ? seuils[0] : null;
  const issue = ISSUE.filter((i) => (stats.issue[i.etat] ?? 0) > 0);
  const ues = stats.ues.slice(0, UES_AFFICHEES);

  return (
    <>
      {stats.provisoire ? (
        <Alert variant="info">
          <AlertDescription>{t("chiffresProvisoiresMoinsDeliberation")}</AlertDescription>
        </Alert>
      ) : null}
      {stats.situationsNonRenseignees > 0 ? (
        <Alert variant="warning">
          <AlertDescription>
            {t("situationsNonRenseignees", { n: stats.situationsNonRenseignees })}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="warning"
          value={NOMBRE.format(stats.etudiantsAuRattrapage)}
          label={t("etudiantsRattrapage")}
          hint={t("deliberes2", {
            pourcent: pourcent(taux(stats.etudiantsAuRattrapage, stats.deliberes)),
          })}
        />
        <StatCard
          tone="success"
          value={pourcent(taux(stats.uesValidees, stats.uesPresentees))}
          label={t("ueValideesRattrapage")}
          hint={t("uePresentees", {
            uesValidees: NOMBRE.format(stats.uesValidees),
            uesPresentees: NOMBRE.format(stats.uesPresentees),
          })}
        />
        <StatCard
          tone="brand"
          value={NOMBRE.format(stats.admisGraceAuRattrapage)}
          label={t("admisGraceRattrapage")}
          hint={t("nonAdmisSessionNormale")}
        />
        <StatCard
          value={
            stats.creditsGagnesMoyenne === null ? "—" : `+${decimal(stats.creditsGagnesMoyenne)}`
          }
          label={t("creditsGagnesMoyenne")}
          hint={t("parEtudiantRattrapage")}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{t("creditsAnnuelsAvantApres")}</CardTitle>
            <CardDescription>{t("moyenneEtudiantsPassesRattrapage")}</CardDescription>
          </CardHeader>
          <CardContent>
            {barres.length === 0 ? (
              <p className="text-sm text-fg-tertiary">{t("aucunEtudiantRattrapage")}</p>
            ) : (
              <>
                <ChartContainer
                  config={configSeries}
                  className="aspect-auto h-72 w-full"
                  aria-hidden
                >
                  <BarChart data={barres} margin={{ left: -8, right: 8, top: 16 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="libelle" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                    <ChartTooltip
                      content={<ChartTooltipContent formatter={(v) => decimal(Number(v))} />}
                    />
                    <ChartLegend
                      content={<ChartLegendContent />}
                      itemSorter={(item) => (item.dataKey === "avant" ? 0 : 1)}
                    />
                    <Bar dataKey="avant" fill="var(--color-avant)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="apres" fill="var(--color-apres)" radius={[4, 4, 0, 0]} />
                    {/* Après les barres : la ligne et son libellé restent visibles. */}
                    {seuil !== null ? (
                      <ReferenceLine
                        y={seuil}
                        stroke="var(--color-fg-primary)"
                        strokeDasharray="4 4"
                        label={{
                          value: t("seuilAnnuelCredits", { decimal: decimal(seuil) }),
                          position: "insideBottomLeft",
                          fontSize: 12,
                          fill: "var(--color-fg-primary)",
                        }}
                      />
                    ) : null}
                  </BarChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>{t("creditsAnnuelsMoyensAvant")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("niveau")}</th>
                      <th scope="col">{t("avantRattrapage")}</th>
                      <th scope="col">{t("apresRattrapage")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {barres.map((b) => (
                      <tr key={b.libelle}>
                        <th scope="row">{b.libelle}</th>
                        <td>{decimal(b.avant)}</td>
                        <td>{decimal(b.apres)}</td>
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
            <CardTitle>{t("issueRattrapage")}</CardTitle>
            <CardDescription>
              {t("etudiantsPassesRattrapage", { n: stats.etudiantsAuRattrapage })}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {issue.length === 0 ? (
              <p className="text-sm text-fg-tertiary">{t("aucunEtudiantRattrapage")}</p>
            ) : (
              <ul className="flex flex-col gap-4" aria-label={t("issueRattrapage")}>
                {issue.map(({ etat, ton }) => {
                  const n = stats.issue[etat] ?? 0;
                  const p = taux(n, stats.etudiantsAuRattrapage);
                  return (
                    <li key={etat} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-3">
                        <DecisionBadge etat={etat} />
                        <span className="flex gap-4 text-sm tabular-nums">
                          <span className="font-medium text-fg-primary">{NOMBRE.format(n)}</span>
                          <span className="w-14 text-right text-fg-tertiary">{pourcent(p)}</span>
                        </span>
                      </div>
                      <Progress
                        value={p ?? 0}
                        tone={ton}
                        aria-label={t("partDes", {
                          decision: texte(`ui.decisions.${etat}`).toLowerCase(),
                        })}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-fg-tertiary">
              {t("dontAdmisGrace", { n: stats.issue.ADMIS_APRES_RATTRAPAGE ?? 0 })}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("ueMoinsValideesSession")}</CardTitle>
          <CardDescription>
            {t("tauxValidationAvantApres")}
            {stats.ues.length > UES_AFFICHEES
              ? t("ueSur", { affichees: UES_AFFICHEES, total: stats.ues.length })
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("code")}</TableHead>
                <TableHead>{t("uniteEnseignement")}</TableHead>
                <TableHead>{t("niveau")}</TableHead>
                <TableHead className="text-right">{t("credits")}</TableHead>
                <TableHead className="text-right">{t("presentesRattrapage")}</TableHead>
                <TableHead>{t("valideeSessionNormale")}</TableHead>
                <TableHead>{t("valideeApresRattrapage")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ues.map((u) => (
                <TableRow key={`${u.niveau}-${u.code}`}>
                  <TableCell className="text-fg-tertiary">{u.code}</TableCell>
                  <TableCell className="font-medium">{u.libelle}</TableCell>
                  <TableCell>{u.niveau}</TableCell>
                  <TableCell className="text-right tabular-nums">{u.credits}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {NOMBRE.format(u.presentesAuRattrapage)}
                  </TableCell>
                  <TableCell>
                    <Taux valeur={u.tauxSessionNormale} ton="warning" />
                  </TableCell>
                  <TableCell>
                    <Taux valeur={u.tauxFinal} ton="success" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}

function Taux({ valeur, ton }: { valeur: number | null; ton: "warning" | "success" }) {
  const { pourcent } = useFormatsStatistiques();
  return (
    <div className="flex items-center gap-3">
      <Progress value={valeur ?? 0} tone={ton} className="w-24" aria-hidden />
      <span className="tabular-nums">{pourcent(valeur)}</span>
    </div>
  );
}
