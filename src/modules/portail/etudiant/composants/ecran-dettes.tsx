import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { DetteEtudiant } from "../types";

/** EC à reprendre, d'après le dernier résultat publié. */
export function EcranDettes({ dettes }: { dettes: DetteEtudiant[] }) {
  const t = useTranslations("portail.etudiant.dettes");
  if (dettes.length === 0) {
    return <EmptyState title={t("aucune")} description={t("aucuneDetail")} />;
  }
  const total = dettes.reduce((s, d) => s + d.credits, 0);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-fg-secondary">
        {t("resume", { nombre: dettes.length, credits: total })}
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("ec")}</TableHead>
            <TableHead>{t("intitule")}</TableHead>
            <TableHead className="text-right">{t("credits")}</TableHead>
            <TableHead>{t("origine")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {dettes.map((d) => (
            <TableRow key={`${d.anneeOrigine}-${d.ec}`}>
              <TableCell className="font-medium">{d.ec}</TableCell>
              <TableCell>{d.libelle}</TableCell>
              <TableCell className="text-right tabular-nums">{d.credits}</TableCell>
              <TableCell>
                {d.niveauOrigine} · {d.anneeOrigine}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
