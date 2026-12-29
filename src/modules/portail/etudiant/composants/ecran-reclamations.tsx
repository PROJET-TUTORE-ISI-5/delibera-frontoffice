"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useFormatage } from "@/i18n/formatage";

import type { ReclamationEtudiant, StatutReclamation } from "../types";
import { jour } from "./date";

const TONS: Record<StatutReclamation, "blue" | "orange" | "green" | "red"> = {
  RECUE: "blue",
  EN_INSTRUCTION: "orange",
  ACCEPTEE: "green",
  REJETEE: "red",
};

/** Suivi des réclamations de l'étudiant, déposées par lui ou au guichet. */
export function EcranReclamations({
  reclamations,
  fuseau,
}: {
  reclamations: ReclamationEtudiant[];
  fuseau?: string;
}) {
  const t = useTranslations("portail.etudiant.reclamations");
  const { formaterDate, formaterDateHeure } = useFormatage();
  if (reclamations.length === 0) {
    return <EmptyState title={t("aucune")} description={t("aucuneDetail")} />;
  }
  return (
    <ul className="flex flex-col gap-4">
      {reclamations.map((r) => (
        <li key={r.id}>
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <CardTitle>{r.objet}</CardTitle>
                <p className="text-sm text-fg-secondary">
                  {r.numero} · {r.annee} · {r.niveau}
                  {r.ec ? ` · ${r.ec}` : ""} ·{" "}
                  {t("deposeeLe", { date: formaterDate(jour(r.dateDepot), "UTC") })}
                </p>
              </div>
              <Badge variant={TONS[r.statut]}>{t(`statuts.${r.statut}`)}</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="whitespace-pre-line">{r.motif}</p>
              {r.issue ? (
                <p className="rounded-md bg-bg-surface p-3">
                  <span className="font-medium">{t("issue")} </span>
                  {r.issue}
                  {r.dateCloture ? ` (${formaterDateHeure(`${r.dateCloture}Z`, fuseau)})` : ""}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
