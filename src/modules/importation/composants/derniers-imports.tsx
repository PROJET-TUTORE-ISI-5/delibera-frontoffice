import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { formaterDateHeure } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import { nombre, TYPES } from "../libelles";
import type { ImportVue } from "../types";

/** Panneau « Derniers imports » (Figma, étape 1) : les cinq plus récents, lien vers l'historique. */
export function DerniersImports({ imports, fuseau }: { imports: ImportVue[]; fuseau: string }) {
  return (
    <aside
      aria-label="Derniers imports"
      className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)"
    >
      <div>
        <h2 className="text-sm font-semibold text-fg-primary">Derniers imports</h2>
        <p className="text-xs text-fg-tertiary">Les plus récents d’abord</p>
      </div>
      {imports.length === 0 ? (
        <p className="text-sm text-fg-tertiary">Aucun import pour l’instant.</p>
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
                {TYPES[x.type].libelle} ·{" "}
                {x.statut === "VALIDE"
                  ? `${nombre(x.nbImportees)} importée(s), ${nombre(x.nbAnomalies)} en anomalie`
                  : "aperçu non validé"}
              </p>
              {x.statut === "EN_ATTENTE" ? (
                <Badge variant="neutral" size="sm" className="mt-1">
                  En attente
                </Badge>
              ) : null}
            </TimelineItem>
          ))}
        </Timeline>
      )}
      <Link href={ROUTES.historiqueImports} className="text-sm font-medium text-brand-blue">
        Tout l’historique
      </Link>
    </aside>
  );
}
