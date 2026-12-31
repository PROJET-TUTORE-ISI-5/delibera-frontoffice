"use client";

import { FileDown, MessageSquareWarning } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { DecisionBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormatage } from "@/i18n/formatage";
import { routeReleveEtudiant } from "@/lib/routes";

import type { AnneeEtudiant } from "../types";
import { jour } from "./date";
import { DialogueReclamation } from "./dialogue-reclamation";

/** Parcours de l'étudiant : une carte par année, résultats visibles une fois publiés. */
export function EcranParcours({ annees }: { annees: AnneeEtudiant[] }) {
  const t = useTranslations("portail.etudiant.parcours");
  if (annees.length === 0) {
    return <EmptyState title={t("aucuneAnnee")} description={t("aucuneAnneeDetail")} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {annees.map((a) => (
        <CarteAnnee key={a.inscriptionAnnuelleId} annee={a} />
      ))}
    </div>
  );
}

function CarteAnnee({ annee }: { annee: AnneeEtudiant }) {
  const t = useTranslations("portail.etudiant.parcours");
  const { formaterNote, formaterCredits, formaterDate } = useFormatage();
  const [reclamer, setReclamer] = useState(false);
  const r = annee.resultat;
  const titre = `${annee.annee} · ${annee.niveau}${annee.filiere ? ` ${annee.filiere}` : ""}`;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <CardTitle>{titre}</CardTitle>
          <p className="text-sm text-fg-secondary">{annee.niveauLibelle}</p>
        </div>
        {r ? <DecisionBadge etat={r.etat} /> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!r ? (
          <Alert variant="info">
            <AlertDescription>
              {annee.publication === "EN_REVISION" ? t("enRevision") : t("nonPublie")}
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-fg-secondary">{t("moyenne")}</dt>
                <dd className="text-lg font-semibold tabular-nums">{formaterNote(r.moyenne)}</dd>
              </div>
              <div>
                <dt className="text-fg-secondary">{t("creditsAnnee")}</dt>
                <dd className="text-lg font-semibold">{formaterCredits(r.creditsAnnuels)}</dd>
              </div>
              <div>
                <dt className="text-fg-secondary">{t("creditsCumules")}</dt>
                <dd className="text-lg font-semibold">{formaterCredits(r.creditsCumules)}</dd>
              </div>
              <div>
                <dt className="text-fg-secondary">{t("publieLe")}</dt>
                <dd className="text-lg font-semibold">
                  {formaterDate(jour(r.datePublication), "UTC")}
                </dd>
              </div>
            </dl>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("ec")}</TableHead>
                  <TableHead>{t("intitule")}</TableHead>
                  <TableHead className="text-right">{t("note")}</TableHead>
                  <TableHead className="text-right">{t("credits")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.ecs.map((ec) => (
                  <TableRow key={ec.resultatEcId}>
                    <TableCell className="font-medium">{ec.code}</TableCell>
                    <TableCell>{ec.libelle}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formaterNote(ec.note)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {ec.creditsAcquis} / {ec.credits}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={routeReleveEtudiant(r.situationId)}
                download
                className={buttonVariants({ variant: "secondary" })}
              >
                <FileDown aria-hidden />
                {t("releve")}
              </a>
              {r.reclamationPossible ? (
                <>
                  <Button variant="ghost" onClick={() => setReclamer(true)}>
                    <MessageSquareWarning />
                    {t("reclamer")}
                  </Button>
                  <span className="text-sm text-fg-secondary">
                    {t("delai", { date: formaterDate(jour(r.finDelaiReclamation), "UTC") })}
                  </span>
                </>
              ) : r.finDelaiReclamation ? (
                <span className="text-sm text-fg-secondary">{t("delaiPasse")}</span>
              ) : null}
            </div>
            <DialogueReclamation annee={annee} ouvert={reclamer} onOpenChange={setReclamer} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
