"use client";

import { PanelRightOpen } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { SearchHighlight } from "@/components/ui/search-highlight";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formaterDateHeure } from "@/lib/format";

import type { EntreeAudit } from "../types";
import { Auteur } from "./auteur";
import { BadgeAction } from "./badge-action";

/**
 * Vue Tableau (SPEC.md § 3) : Date-heure, Utilisateur, Action, Objet, Motif. La page vient de
 * l'API (50 entrées, déjà triées) : pas de tri ni de filtre local, qui ne porteraient que sur la page.
 */
export function TableauJournal({
  entrees,
  texte,
  fuseau,
  onOuvrir,
  onFiltrerAuteur,
}: {
  entrees: EntreeAudit[];
  texte?: string;
  fuseau: string;
  onOuvrir: (id: number) => void;
  onFiltrerAuteur: (utilisateurId: number) => void;
}) {
  const t = useTranslations("audit.ecrans");
  return (
    <Table stickyHeader>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-36">{t("dateHeure")}</TableHead>
          <TableHead>{t("utilisateur")}</TableHead>
          <TableHead>{t("action")}</TableHead>
          <TableHead>{t("objet")}</TableHead>
          <TableHead>{t("motif")}</TableHead>
          <TableHead className="w-10">
            <span className="sr-only">{t("detail")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entrees.map((e) => (
          <TableRow key={e.id} className="cursor-pointer" onClick={() => onOuvrir(e.id)}>
            <TableCell className="whitespace-nowrap tabular-nums">
              {formaterDateHeure(e.dateAction, fuseau)}
            </TableCell>
            <TableCell>
              <Auteur entree={e} onFiltrer={onFiltrerAuteur} />
            </TableCell>
            <TableCell>
              <BadgeAction entree={e} />
            </TableCell>
            <TableCell className="max-w-md">
              <SearchHighlight text={e.resume ?? "—"} query={texte ?? ""} />
            </TableCell>
            <TableCell className="max-w-xs truncate text-fg-secondary">
              {e.motif ? <SearchHighlight text={e.motif} query={texte ?? ""} /> : "—"}
            </TableCell>
            <TableCell onClick={(ev) => ev.stopPropagation()}>
              <Button
                variant="ghost-muted"
                size="icon"
                aria-label={t("detailEntree2", {
                  dateHeure: formaterDateHeure(e.dateAction, fuseau),
                })}
                onClick={() => onOuvrir(e.id)}
              >
                <PanelRightOpen />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
