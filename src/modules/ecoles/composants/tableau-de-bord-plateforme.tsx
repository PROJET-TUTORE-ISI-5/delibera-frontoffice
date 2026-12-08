"use client";

import { Building2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { routeFicheEcole } from "@/lib/routes";
import { cn } from "@/lib/utils";

import {
  cleSerie,
  ecolesParComptes,
  lignesConnexions,
  moisCourt,
  part,
  periodeMois,
  syntheseUtilisation,
} from "../libelles";
import type { UtilisationEcole, UtilisationPlateforme } from "../types";
import { DialogueNouvelleEcole } from "./dialogue-nouvelle-ecole";

/** Couleurs des écoles actives (jetons du design system) ; une école suspendue est en gris. */
const COULEURS = [
  "var(--color-brand-blue)",
  "var(--color-badge-violet)",
  "var(--color-badge-green)",
  "var(--color-badge-orange)",
  "var(--color-status-info)",
  "var(--color-badge-red)",
];
const COULEUR_SUSPENDUE = "var(--color-chart-2)";

const NOMBRE = new Intl.NumberFormat("fr-FR");
const pluriel = (n: number, singulier: string, plurielMot = `${singulier}s`) =>
  n > 1 ? plurielMot : singulier;

function seriesGraphique(ecoles: readonly UtilisationEcole[]): ChartConfig {
  let rang = 0;
  return Object.fromEntries(
    ecoles.map((e) => {
      const suspendue = e.statut === "SUSPENDUE";
      const color = suspendue ? COULEUR_SUSPENDUE : COULEURS[rang++ % COULEURS.length];
      return [cleSerie(e), { label: suspendue ? `${e.code} (suspendue)` : e.code, color }];
    }),
  );
}

function codes(ecoles: readonly UtilisationEcole[]): string {
  if (ecoles.length === 0) return "Aucune";
  const premiers = ecoles.slice(0, 4).map((e) => e.code);
  const reste = ecoles.length - premiers.length;
  return reste > 0
    ? `${premiers.join(" · ")} et ${reste} autre${reste > 1 ? "s" : ""}`
    : premiers.join(" · ");
}

/**
 * CU15 – Tableau de bord de la console (maquette « Console – tableau de bord ») : écoles par
 * statut, comptes, délibérations en cours, connexions réussies par mois et par école, comptes par
 * école. Des volumes seulement : ni note, ni décision, ni identité d'étudiant (BNF13).
 */
export function TableauDeBordPlateforme({ utilisation }: { utilisation: UtilisationPlateforme }) {
  const router = useRouter();
  const [creation, setCreation] = useState(false);
  const synthese = useMemo(() => syntheseUtilisation(utilisation), [utilisation]);
  const series = useMemo(() => seriesGraphique(utilisation.ecoles), [utilisation.ecoles]);
  const lignes = useMemo(() => lignesConnexions(utilisation), [utilisation]);
  const parComptes = useMemo(() => ecolesParComptes(utilisation), [utilisation]);
  const actives = utilisation.ecoles.filter((e) => e.statut === "ACTIVE");
  const suspendues = utilisation.ecoles.filter((e) => e.statut === "SUSPENDUE");
  const derniere = utilisation.ecoles.at(-1);

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>Plateforme</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Tableau de bord</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Tableau de bord"
        description="Écoles clientes de Délibéra · état et utilisation, sans aucune donnée académique"
        actions={
          <Button variant="primary" onClick={() => setCreation(true)}>
            <Plus />
            Nouvelle école
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="success"
          value={NOMBRE.format(synthese.actives)}
          label={pluriel(synthese.actives, "École active", "Écoles actives")}
          hint={codes(actives)}
        />
        <StatCard
          tone="warning"
          value={NOMBRE.format(synthese.suspendues)}
          label={pluriel(synthese.suspendues, "École suspendue", "Écoles suspendues")}
          hint={codes(suspendues)}
        />
        <StatCard
          tone="brand"
          value={NOMBRE.format(synthese.comptes)}
          label={pluriel(synthese.comptes, "Compte")}
          hint={
            synthese.comptesSuspendues > 0
              ? `dont ${NOMBRE.format(synthese.comptesSuspendues)} dans ${suspendues.length > 1 ? "les écoles suspendues" : "l’école suspendue"}`
              : "tous rôles confondus"
          }
        />
        <StatCard
          tone="neutral"
          value={NOMBRE.format(synthese.deliberationsEnCours)}
          label={pluriel(
            synthese.deliberationsEnCours,
            "Délibération en cours",
            "Délibérations en cours",
          )}
          hint="toutes écoles"
        />
      </div>

      <Alert variant="info" role="note">
        <AlertTitle>Aucune donnée académique</AlertTitle>
        <AlertDescription>
          La console ne montre ni notes, ni décisions, ni dossiers d’étudiants : seulement l’état
          des écoles clientes et leur utilisation.
          {utilisation.sourcesEnAttente.length > 0
            ? ` Pas encore disponibles, comptés à 0 : ${utilisation.sourcesEnAttente.join(", ")}.`
            : null}
        </AlertDescription>
      </Alert>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Connexions réussies par mois</CardTitle>
            <CardDescription>Toutes écoles, {periodeMois(utilisation.mois)}</CardDescription>
          </CardHeader>
          <CardContent>
            {utilisation.ecoles.length === 0 ? (
              <EmptyState
                icon={<Building2 />}
                title="Aucune école cliente"
                description="Les connexions apparaîtront ici dès la première école créée."
              />
            ) : (
              <>
                <ChartContainer config={series} className="aspect-auto h-72 w-full" aria-hidden>
                  <BarChart data={lignes} margin={{ left: -8, right: 8 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="mois" tickLine={false} axisLine={false} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                      tickFormatter={(v: number) => NOMBRE.format(v)}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    {utilisation.ecoles.map((e) => (
                      <Bar
                        key={cleSerie(e)}
                        dataKey={cleSerie(e)}
                        stackId="connexions"
                        fill={`var(--color-${cleSerie(e)})`}
                        radius={e === derniere ? [4, 4, 0, 0] : 0}
                      />
                    ))}
                  </BarChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Connexions réussies par mois et par école</caption>
                  <thead>
                    <tr>
                      <th scope="col">École</th>
                      {utilisation.mois.map((m) => (
                        <th key={m} scope="col">
                          {moisCourt(m)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {utilisation.ecoles.map((e) => (
                      <tr key={e.id}>
                        <th scope="row">{e.nom}</th>
                        {utilisation.mois.map((m, i) => (
                          <td key={m}>{e.connexionsParMois[i] ?? 0}</td>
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
            <CardTitle>Comptes par école</CardTitle>
            <CardDescription>
              {NOMBRE.format(synthese.comptes)} {pluriel(synthese.comptes, "compte")}, tous rôles
              confondus
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {parComptes.length === 0 ? (
              <p className="text-sm text-fg-tertiary">Aucune école cliente.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {parComptes.map((e) => {
                  const suspendue = e.statut === "SUSPENDUE";
                  const valeur =
                    synthese.comptes > 0 ? (e.comptes.total / synthese.comptes) * 100 : 0;
                  return (
                    <li key={e.id} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline gap-3 text-sm">
                        <Link
                          href={routeFicheEcole(e.id)}
                          className={cn(
                            "min-w-0 flex-1 truncate rounded-sm outline-none hover:underline focus-visible:shadow-(--shadow-focus)",
                            suspendue ? "text-fg-tertiary" : "text-fg-primary",
                          )}
                        >
                          {e.nom} ({e.code}){suspendue ? " · suspendue" : ""}
                        </Link>
                        <span className="font-medium text-fg-primary tabular-nums">
                          {NOMBRE.format(e.comptes.total)}
                        </span>
                        <span className="w-14 text-right text-fg-tertiary tabular-nums">
                          {part(e.comptes.total, synthese.comptes)}
                        </span>
                      </div>
                      <Progress
                        value={valeur}
                        tone={suspendue ? "warning" : "brand"}
                        aria-label={`Part des comptes de ${e.nom}`}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {synthese.comptesSuspendues > 0 ? (
              <p className="text-xs text-fg-tertiary">
                Les comptes{" "}
                {suspendues.length > 1
                  ? "des écoles suspendues"
                  : `de l’école ${suspendues[0]?.code ?? "suspendue"}`}{" "}
                sont conservés, mais ne peuvent plus se connecter tant que la suspension dure.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {creation ? (
        <DialogueNouvelleEcole
          onFermer={() => setCreation(false)}
          onCreee={(id) => router.push(routeFicheEcole(id))}
        />
      ) : null}
    </>
  );
}
