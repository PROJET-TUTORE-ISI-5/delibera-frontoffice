"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { DECISION_STATES, DecisionBadge } from "@/components/ui/badge";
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
import { decimal, NOMBRE, pourcent } from "./format-statistiques";

const SERIES = {
  avant: { label: "Avant rattrapage", color: "var(--color-chart-2)" },
  apres: { label: "Après rattrapage", color: "var(--color-brand-blue)" },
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
          <AlertDescription>
            Chiffres provisoires : au moins une délibération de la sélection n’est pas clôturée.
          </AlertDescription>
        </Alert>
      ) : null}
      {stats.situationsNonRenseignees > 0 ? (
        <Alert variant="warning">
          <AlertDescription>
            {NOMBRE.format(stats.situationsNonRenseignees)} situation(s) calculée(s) avant
            l’enregistrement des résultats de session normale : elles ne comptent pas dans
            l’avant/après. Un recalcul les complète.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="warning"
          value={NOMBRE.format(stats.etudiantsAuRattrapage)}
          label="Étudiants au rattrapage"
          hint={`${pourcent(taux(stats.etudiantsAuRattrapage, stats.deliberes))} des délibérés`}
        />
        <StatCard
          tone="success"
          value={pourcent(taux(stats.uesValidees, stats.uesPresentees))}
          label="UE validées au rattrapage"
          hint={`${NOMBRE.format(stats.uesValidees)} sur ${NOMBRE.format(stats.uesPresentees)} UE présentées`}
        />
        <StatCard
          tone="brand"
          value={NOMBRE.format(stats.admisGraceAuRattrapage)}
          label="Admis grâce au rattrapage"
          hint="non admis en session normale"
        />
        <StatCard
          value={
            stats.creditsGagnesMoyenne === null ? "—" : `+${decimal(stats.creditsGagnesMoyenne)}`
          }
          label="Crédits gagnés en moyenne"
          hint="par étudiant passé au rattrapage"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Crédits annuels avant et après rattrapage</CardTitle>
            <CardDescription>
              Moyenne des étudiants passés au rattrapage, par niveau
            </CardDescription>
          </CardHeader>
          <CardContent>
            {barres.length === 0 ? (
              <p className="text-sm text-fg-tertiary">Aucun étudiant au rattrapage.</p>
            ) : (
              <>
                <ChartContainer config={SERIES} className="aspect-auto h-72 w-full" aria-hidden>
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
                          value: `Seuil annuel : ${decimal(seuil)} crédits`,
                          position: "insideBottomLeft",
                          fontSize: 12,
                          fill: "var(--color-fg-primary)",
                        }}
                      />
                    ) : null}
                  </BarChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Crédits annuels moyens avant et après rattrapage</caption>
                  <thead>
                    <tr>
                      <th scope="col">Niveau</th>
                      <th scope="col">Avant rattrapage</th>
                      <th scope="col">Après rattrapage</th>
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
            <CardTitle>Issue du rattrapage</CardTitle>
            <CardDescription>
              {NOMBRE.format(stats.etudiantsAuRattrapage)} étudiants passés au rattrapage
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {issue.length === 0 ? (
              <p className="text-sm text-fg-tertiary">Aucun étudiant au rattrapage.</p>
            ) : (
              <ul className="flex flex-col gap-4" aria-label="Issue du rattrapage">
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
                        aria-label={`Part des ${DECISION_STATES[etat].label.toLowerCase()}`}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-fg-tertiary">
              Dont {NOMBRE.format(stats.issue.ADMIS_APRES_RATTRAPAGE ?? 0)} admis grâce au
              rattrapage : ils n’atteignaient pas les conditions de passage en session normale.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>UE les moins validées en session normale</CardTitle>
          <CardDescription>
            Taux de validation avant et après rattrapage
            {stats.ues.length > UES_AFFICHEES
              ? ` · ${UES_AFFICHEES} UE sur ${stats.ues.length}`
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Unité d’enseignement</TableHead>
                <TableHead>Niveau</TableHead>
                <TableHead className="text-right">Crédits</TableHead>
                <TableHead className="text-right">Présentés au rattrapage</TableHead>
                <TableHead>Validée en session normale</TableHead>
                <TableHead>Validée après rattrapage</TableHead>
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
  return (
    <div className="flex items-center gap-3">
      <Progress value={valeur ?? 0} tone={ton} className="w-24" aria-hidden />
      <span className="tabular-nums">{pourcent(valeur)}</span>
    </div>
  );
}
