"use client";

import { Building2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useLocale, useTranslations } from "next-intl";
import { useTraducteurLibre } from "@/i18n/texte";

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

const pluriel = (n: number, singulier: string, plurielMot: string) =>
  n > 1 ? plurielMot : singulier;

type T = ReturnType<typeof useTranslations<"ecoles.ecrans">>;

function seriesGraphique(t: T, ecoles: readonly UtilisationEcole[]): ChartConfig {
  let rang = 0;
  return Object.fromEntries(
    ecoles.map((e) => {
      const suspendue = e.statut === "SUSPENDUE";
      const color = suspendue ? COULEUR_SUSPENDUE : COULEURS[rang++ % COULEURS.length];
      return [
        cleSerie(e),
        { label: suspendue ? t("serieSuspendue", { code: e.code }) : e.code, color },
      ];
    }),
  );
}

function codes(t: T, ecoles: readonly UtilisationEcole[]): string {
  if (ecoles.length === 0) return t("aucune");
  const premiers = ecoles.slice(0, 4).map((e) => e.code);
  const reste = ecoles.length - premiers.length;
  return reste > 0
    ? t("codesEtAutres", { codes: premiers.join(" · "), n: reste })
    : premiers.join(" · ");
}

/**
 * CU15 – Tableau de bord de la console (maquette « Console – tableau de bord ») : écoles par
 * statut, comptes, délibérations en cours, connexions réussies par mois et par école, comptes par
 * école. Des volumes seulement : ni note, ni décision, ni identité d'étudiant (BNF13).
 */
export function TableauDeBordPlateforme({ utilisation }: { utilisation: UtilisationPlateforme }) {
  const tl = useTraducteurLibre();
  const t = useTranslations("ecoles.ecrans");
  const langue = useLocale();
  const NOMBRE = new Intl.NumberFormat(langue);
  const router = useRouter();
  const [creation, setCreation] = useState(false);
  const synthese = useMemo(() => syntheseUtilisation(utilisation), [utilisation]);
  const series = useMemo(() => seriesGraphique(t, utilisation.ecoles), [t, utilisation.ecoles]);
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
              <BreadcrumbItem>{t("plateforme")}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t("tableauBord")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("tableauBord")}
        description={t("ecolesClientesDeliberaEtat")}
        actions={
          <Button variant="primary" onClick={() => setCreation(true)}>
            <Plus />
            {t("nouvelleEcole")}
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="success"
          value={NOMBRE.format(synthese.actives)}
          label={pluriel(synthese.actives, t("ecoleActive"), t("ecolesActives"))}
          hint={codes(t, actives)}
        />
        <StatCard
          tone="warning"
          value={NOMBRE.format(synthese.suspendues)}
          label={pluriel(synthese.suspendues, t("ecoleSuspendue2"), t("ecolesSuspendues"))}
          hint={codes(t, suspendues)}
        />
        <StatCard
          tone="brand"
          value={NOMBRE.format(synthese.comptes)}
          label={t("libelleComptes", { n: synthese.comptes })}
          hint={
            synthese.comptesSuspendues > 0
              ? t("dontDans", {
                  n: NOMBRE.format(synthese.comptesSuspendues),
                  ou: suspendues.length > 1 ? t("ecolesSuspendues2") : t("ecoleSuspendue3"),
                })
              : t("tousRolesConfondus")
          }
        />
        <StatCard
          tone="neutral"
          value={NOMBRE.format(synthese.deliberationsEnCours)}
          label={pluriel(
            synthese.deliberationsEnCours,
            t("deliberationCours"),
            t("deliberationsCours"),
          )}
          hint={t("toutesEcolesMin")}
        />
      </div>

      <Alert variant="info" role="note">
        <AlertTitle>{t("aucuneDonneeAcademique")}</AlertTitle>
        <AlertDescription>
          {t("consoleMontreNiNotes")}
          {utilisation.sourcesEnAttente.length > 0
            ? ` ${t("sourcesEnAttente", { sources: utilisation.sourcesEnAttente.join(", ") })}`
            : null}
        </AlertDescription>
      </Alert>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{t("connexionsReussiesMois")}</CardTitle>
            <CardDescription>
              {t("toutesEcoles", { periodeMois: periodeMois(utilisation.mois, langue, tl) })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {utilisation.ecoles.length === 0 ? (
              <EmptyState
                icon={<Building2 />}
                title={t("aucuneEcoleCliente")}
                description={t("connexionsApparaitrontIciPremiere")}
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
                  <caption>{t("connexionsReussiesMoisEcole")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("ecole")}</th>
                      {utilisation.mois.map((m) => (
                        <th key={m} scope="col">
                          {moisCourt(m, langue)}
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
            <CardTitle>{t("comptesEcole")}</CardTitle>
            <CardDescription>
              {t("comptesTousRoles", {
                nombre: NOMBRE.format(synthese.comptes),
                n: synthese.comptes,
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {parComptes.length === 0 ? (
              <p className="text-sm text-fg-tertiary">{t("aucuneEcoleCliente2")}</p>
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
                          {e.nom} ({e.code}){suspendue ? t("suspendueSuffixe") : ""}
                        </Link>
                        <span className="font-medium text-fg-primary tabular-nums">
                          {NOMBRE.format(e.comptes.total)}
                        </span>
                        <span className="w-14 text-right text-fg-tertiary tabular-nums">
                          {part(e.comptes.total, synthese.comptes, langue)}
                        </span>
                      </div>
                      <Progress
                        value={valeur}
                        tone={suspendue ? "warning" : "brand"}
                        aria-label={t("partComptes", { nom: e.nom })}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {synthese.comptesSuspendues > 0 ? (
              <p className="text-xs text-fg-tertiary">
                {t("comptesConserves", {
                  de:
                    suspendues.length > 1
                      ? t("ecolesSuspendues3")
                      : t("deLEcole", { code: suspendues[0]?.code ?? "" }),
                })}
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
