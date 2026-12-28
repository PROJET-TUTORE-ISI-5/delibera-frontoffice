import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Badge } from "@/components/ui/badge";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { ROUTES } from "@/lib/routes";

import { TYPES } from "../libelles";
import type { ImportVue } from "../types";

/** Panneau « Derniers imports » (Figma, étape 1) : les cinq plus récents, lien vers l'historique. */
export function DerniersImports({ imports, fuseau }: { imports: ImportVue[]; fuseau: string }) {
  const texte = useTexte();
  const { formaterDateHeure } = useFormatage();
  const t = useTranslations("importation.ecrans");
  return (
    <aside
      aria-label={t("derniersImports")}
      className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)"
    >
      <div>
        <h2 className="text-sm font-semibold text-fg-primary">{t("derniersImports")}</h2>
        <p className="text-xs text-fg-tertiary">{t("plusRecentsAbord")}</p>
      </div>
      {imports.length === 0 ? (
        <p className="text-sm text-fg-tertiary">{t("aucunImportInstant")}</p>
      ) : (
        <Timeline>
          {imports.map((x) => (
            <TimelineItem
              key={x.id}
              tone={x.statut === "VALIDE" ? (x.nbAnomalies > 0 ? "warning" : "success") : "neutral"}
              title={<span className="break-all">{x.nomFichier}</span>}
              time={formaterDateHeure(`${x.dateImport}Z`, fuseau)}
            >
              <p className="text-xs text-fg-tertiary">
                {texte(TYPES[x.type].libelle)} ·{" "}
                {x.statut === "VALIDE"
                  ? t("importeesAnomalies", { importees: x.nbImportees, anomalies: x.nbAnomalies })
                  : t("apercuNonValide")}
              </p>
              {x.statut === "EN_ATTENTE" ? (
                <Badge variant="neutral" size="sm" className="mt-1">
                  {t("attente")}
                </Badge>
              ) : null}
            </TimelineItem>
          ))}
        </Timeline>
      )}
      <Link href={ROUTES.historiqueImports} className="text-sm font-medium text-brand-blue">
        {t("toutHistorique")}
      </Link>
    </aside>
  );
}
