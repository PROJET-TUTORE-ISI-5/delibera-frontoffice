"use client";

import { BarChart3, Download } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { DECISION_STATES, DecisionBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter";
import { Progress } from "@/components/ui/progress";
import { SelectMenu } from "@/components/ui/select-menu";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api/client";
import type { EtatDecision } from "@/modules/deliberation/types";

import { nombre, parAnnee, parFiliere, part, versRecherche } from "../statistiques";
import type {
  FiltresStatistiques,
  LigneStatistiques,
  Statistiques,
  StatistiquesJury,
  StatistiquesRattrapage,
  VueStatistiques,
} from "../types";
import { NOMBRE, pourcent } from "./format-statistiques";
import { VueJury } from "./vue-jury";
import { VueRattrapage } from "./vue-rattrapage";

type Option = { id: number; code: string; libelle?: string };

/** Données de l'onglet ouvert ; `stats` est nul si rien n'est accessible (403). */
export type DonneesStatistiques =
  | { vue: "ensemble"; stats: Statistiques | null }
  | { vue: "rattrapage"; stats: StatistiquesRattrapage | null }
  | { vue: "jury"; stats: StatistiquesJury | null };

const ONGLETS: { vue: VueStatistiques; libelle: string }[] = [
  { vue: "ensemble", libelle: "Vue d’ensemble" },
  { vue: "rattrapage", libelle: "UE et rattrapage" },
  { vue: "jury", libelle: "Décisions du jury" },
];

/** Aucun résultat à montrer dans la sélection. */
function estVide(donnees: DonneesStatistiques): boolean {
  if (donnees.stats === null) return false;
  switch (donnees.vue) {
    case "ensemble":
      return donnees.stats.synthese.effectif === 0;
    case "rattrapage":
      return donnees.stats.deliberes === 0 && donnees.stats.ues.length === 0;
    case "jury":
      return donnees.stats.deliberes === 0 && donnees.stats.casADeliberer === 0;
  }
}

/** Séries du graphique par niveau : les admis après rattrapage comptent parmi les admis. */
const SERIES = {
  admis: { label: "Admis", color: "var(--color-status-success)" },
  sousCondition: { label: "Sous condition", color: "var(--color-status-warning)" },
  bloque: { label: "Bloqué pour dette", color: "var(--color-badge-violet)" },
  ajourne: { label: "Ajourné", color: "var(--color-status-danger)" },
  aDeliberer: { label: "À délibérer", color: "var(--color-chart-2)" },
} satisfies ChartConfig;
type Serie = keyof typeof SERIES;

const SERIE_TAUX = {
  taux: { label: "Taux d'admission", color: "var(--color-brand-blue)" },
} satisfies ChartConfig;

/** Ordre de la répartition, comme sur la maquette ; « à délibérer » seulement s'il en reste. */
const REPARTITION: { etat: EtatDecision; ton: "success" | "warning" | "danger" }[] = [
  { etat: "ADMIS", ton: "success" },
  { etat: "ADMIS_APRES_RATTRAPAGE", ton: "success" },
  { etat: "SOUS_CONDITION", ton: "warning" },
  { etat: "BLOQUE_POUR_DETTE", ton: "danger" },
  { etat: "AJOURNE", ton: "danger" },
  { etat: "A_DELIBERER", ton: "warning" },
];

function valeursSeries(l: LigneStatistiques): Record<Serie, number> {
  return {
    admis: nombre(l, "ADMIS") + nombre(l, "ADMIS_APRES_RATTRAPAGE"),
    sousCondition: nombre(l, "SOUS_CONDITION"),
    bloque: nombre(l, "BLOQUE_POUR_DETTE"),
    ajourne: nombre(l, "AJOURNE"),
    aDeliberer: nombre(l, "A_DELIBERER"),
  };
}

/**
 * M8 – CU10 : statistiques en trois onglets (vue d'ensemble, UE et rattrapage, décisions du
 * jury), onglet et filtres dans l'URL, export XLSX.
 */
export function EcranStatistiques({
  donnees,
  filtres,
  annees,
  niveaux,
  filieres,
  fuseau,
}: {
  donnees: DonneesStatistiques;
  filtres: FiltresStatistiques;
  annees: Option[];
  niveaux: Option[];
  filieres: Option[];
  fuseau: string;
}) {
  const router = useRouter();
  const chemin = usePathname();
  const [enCours, naviguer] = useTransition();
  const filtrer = (suivant: FiltresStatistiques) =>
    naviguer(() =>
      router.replace(`${chemin}${versRecherche(suivant, donnees.vue)}`, { scroll: false }),
    );
  const choix = (cle: keyof FiltresStatistiques) => (v: string) =>
    filtrer({ ...filtres, [cle]: v ? Number(v) : undefined });
  const options = (liste: Option[]) =>
    liste.map((o) => ({ value: String(o.id), label: o.code, description: o.libelle }));

  return (
    <div className="flex flex-col gap-6" aria-busy={enCours}>
      <Tabs value={donnees.vue}>
        <TabsList variant="underline" aria-label="Vues des statistiques">
          {ONGLETS.map((o) => (
            <TabsTrigger key={o.vue} value={o.vue} asChild>
              <Link href={`${chemin}${versRecherche(filtres, o.vue)}`} scroll={false}>
                {o.libelle}
              </Link>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar>
          <SelectMenu
            label="Année"
            allLabel="Toutes"
            value={filtres.anneeId ? String(filtres.anneeId) : ""}
            onValueChange={choix("anneeId")}
            options={options(annees)}
          />
          <SelectMenu
            label="Niveau"
            allLabel="Tous"
            value={filtres.niveauId ? String(filtres.niveauId) : ""}
            onValueChange={choix("niveauId")}
            options={options(niveaux)}
          />
          <SelectMenu
            label="Filière"
            allLabel="Toutes"
            value={filtres.filiereId ? String(filtres.filiereId) : ""}
            onValueChange={choix("filiereId")}
            options={options(filieres)}
          />
        </FilterBar>
        {donnees.stats ? (
          <a
            href={api.url("/statistiques/export", filtres)}
            download
            className={buttonVariants({ variant: "secondary" })}
          >
            <Download aria-hidden />
            Exporter (XLSX)
          </a>
        ) : null}
      </div>
      {donnees.stats === null ? (
        <Alert variant="warning">
          <AlertDescription>
            Aucune délibération de cette sélection ne vous est ouverte en statistiques
            (STATS_CONSULTER sur le niveau, ou présidence du jury).
          </AlertDescription>
        </Alert>
      ) : estVide(donnees) ? (
        <EmptyState
          icon={<BarChart3 />}
          title="Aucun résultat dans cette sélection"
          description="Les statistiques portent sur les délibérations pré-délibérées. Changez de filtre ou lancez une pré-délibération."
        />
      ) : donnees.vue === "ensemble" ? (
        <VueEnsemble stats={donnees.stats} />
      ) : donnees.vue === "rattrapage" ? (
        <VueRattrapage stats={donnees.stats} />
      ) : (
        <VueJury stats={donnees.stats} fuseau={fuseau} />
      )}
    </div>
  );
}

function VueEnsemble({ stats }: { stats: Statistiques }) {
  const s = stats.synthese;
  const annees = parAnnee(stats.parNiveau);
  const plusieursAnnees = annees.length > 1;
  const niveaux = new Set(stats.parNiveau.map((l) => l.niveau)).size;
  const sousCondition = nombre(s, "SOUS_CONDITION");
  const ajournes = nombre(s, "AJOURNE");
  const bloques = nombre(s, "BLOQUE_POUR_DETTE");
  const apresRattrapage = nombre(s, "ADMIS_APRES_RATTRAPAGE");
  const aDeliberer = nombre(s, "A_DELIBERER");
  const barres = stats.parNiveau.map((l) => ({
    libelle: plusieursAnnees ? `${l.niveau} · ${l.annee}` : (l.niveau ?? ""),
    ...valeursSeries(l),
  }));
  const series = (Object.keys(SERIES) as Serie[]).filter(
    (k) => k !== "aDeliberer" || aDeliberer > 0,
  );
  const filieres = parFiliere(stats.parFiliere);

  return (
    <>
      {stats.provisoire ? (
        <Alert variant="info">
          <AlertDescription>
            Chiffres provisoires : au moins une délibération de la sélection n’est pas clôturée.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="brand"
          value={NOMBRE.format(s.deliberes)}
          label="Étudiants délibérés"
          hint={`${niveaux} niveau${niveaux > 1 ? "x" : ""} · ${annees.length} année${annees.length > 1 ? "s" : ""}${aDeliberer > 0 ? ` · ${aDeliberer} à délibérer` : ""}`}
        />
        <StatCard
          tone="success"
          value={pourcent(s.tauxAdmission)}
          label="Taux d’admission"
          hint={`${NOMBRE.format(s.admis)} admis dont ${NOMBRE.format(apresRattrapage)} après rattrapage`}
        />
        <StatCard
          tone="warning"
          value={NOMBRE.format(sousCondition)}
          label="Sous condition"
          hint={`${pourcent(part(sousCondition, s.deliberes))} des délibérés`}
        />
        <StatCard
          tone="danger"
          value={NOMBRE.format(ajournes + bloques)}
          label="Ajournés ou bloqués"
          hint={`${NOMBRE.format(ajournes)} ajournés · ${NOMBRE.format(bloques)} bloqués pour dette`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Décisions par niveau</CardTitle>
            <CardDescription>Nombre d’étudiants par résultat retenu</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={SERIES} className="aspect-auto h-72 w-full" aria-hidden>
              <BarChart data={barres} margin={{ left: -8, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="libelle" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend
                  content={<ChartLegendContent />}
                  itemSorter={(item) => series.indexOf(item.dataKey as Serie)}
                />
                {series.map((k, i) => (
                  <Bar
                    key={k}
                    dataKey={k}
                    stackId="decisions"
                    fill={`var(--color-${k})`}
                    radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                  />
                ))}
              </BarChart>
            </ChartContainer>
            <table className="sr-only">
              <caption>Décisions par niveau</caption>
              <thead>
                <tr>
                  <th scope="col">Niveau</th>
                  {series.map((k) => (
                    <th key={k} scope="col">
                      {SERIES[k].label}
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Répartition des décisions</CardTitle>
            <CardDescription>
              {NOMBRE.format(s.effectif)} étudiants dans la sélection
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="flex flex-col gap-4" aria-label="Répartition des décisions">
              {REPARTITION.filter((r) => r.etat !== "A_DELIBERER" || aDeliberer > 0).map(
                ({ etat, ton }) => {
                  const n = nombre(s, etat);
                  const p = part(n, s.effectif);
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
                },
              )}
            </ul>
            {apresRattrapage > 0 ? (
              <p className="text-xs text-fg-tertiary">
                Les {NOMBRE.format(apresRattrapage)} admis après rattrapage comptent dans le taux
                d’admission.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Taux d’admission par année</CardTitle>
            <CardDescription>Part des délibérés admis, filtres appliqués</CardDescription>
          </CardHeader>
          <CardContent>
            {plusieursAnnees ? (
              <>
                <ChartContainer config={SERIE_TAUX} className="aspect-auto h-64 w-full" aria-hidden>
                  <LineChart
                    data={annees.map((a) => ({ annee: a.annee, taux: a.tauxAdmission }))}
                    margin={{ left: -8, right: 16, top: 8 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="annee" tickLine={false} axisLine={false} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      domain={[0, 100]}
                      tickFormatter={(v: number) => `${v} %`}
                    />
                    <ChartTooltip
                      content={<ChartTooltipContent formatter={(v) => pourcent(Number(v))} />}
                    />
                    <Line
                      dataKey="taux"
                      stroke="var(--color-taux)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  </LineChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Taux d’admission par année</caption>
                  <tbody>
                    {annees.map((a) => (
                      <tr key={a.annee}>
                        <th scope="row">{a.annee}</th>
                        <td>{pourcent(a.tauxAdmission)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <p className="text-sm text-fg-tertiary">
                La sélection ne couvre qu’une année ({annees[0]?.annee}) : taux d’admission de{" "}
                {pourcent(annees[0]?.tauxAdmission ?? null)}. Retirez le filtre d’année pour
                comparer les années.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Synthèse par filière</CardTitle>
            <CardDescription>Délibérés et taux d’admission</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filière</TableHead>
                  <TableHead>Niveaux</TableHead>
                  <TableHead className="text-right">Délibérés</TableHead>
                  <TableHead>Taux d’admission</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filieres.map((f) => (
                  <TableRow key={f.filiere ?? ""}>
                    <TableCell className="font-medium">{f.filiere ?? "Sans filière"}</TableCell>
                    <TableCell className="text-fg-tertiary">{f.niveaux.join(", ")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {NOMBRE.format(f.deliberes)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Progress
                          value={f.tauxAdmission ?? 0}
                          tone="success"
                          className="w-24"
                          aria-hidden
                        />
                        <span className="tabular-nums">{pourcent(f.tauxAdmission)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
