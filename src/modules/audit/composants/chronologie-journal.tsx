"use client";

import { useLocale, useTranslations } from "next-intl";

import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { useTraducteurLibre } from "@/i18n/texte";
import { SearchHighlight } from "@/components/ui/search-highlight";

import { grouperParJour, heure, nombreEntrees, TON_CATEGORIE } from "../libelles";
import type { EntreeAudit } from "../types";
import { Auteur } from "./auteur";
import { BadgeAction } from "./badge-action";

/** Vue Chronologie (SPEC.md § 3) : entrées de la page groupées par jour de l'école. */
export function ChronologieJournal({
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
  const tl = useTraducteurLibre();
  const langue = useLocale();
  return (
    <div className="flex flex-col gap-6">
      {grouperParJour(entrees, fuseau, langue).map((jour) => (
        <section
          key={jour.cle}
          aria-labelledby={`jour-${jour.cle}`}
          className="flex flex-col gap-3"
        >
          <h2
            id={`jour-${jour.cle}`}
            className="flex items-baseline gap-2 text-sm font-semibold text-fg-primary first-letter:uppercase"
          >
            {jour.libelle}
            <span className="text-xs font-normal text-fg-tertiary">
              {nombreEntrees(tl, jour.entrees.length)}
            </span>
          </h2>
          <Timeline>
            {jour.entrees.map((e) => (
              <TimelineItem
                key={e.id}
                tone={TON_CATEGORIE[e.categorieAction]}
                time={heure(e.dateAction, fuseau, langue)}
                title={
                  <button
                    type="button"
                    onClick={() => onOuvrir(e.id)}
                    className="cursor-pointer text-left hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    <SearchHighlight text={e.resume ?? e.libelleAction} query={texte ?? ""} />
                  </button>
                }
              >
                <span className="flex flex-wrap items-center gap-2">
                  <BadgeAction entree={e} />
                  <Auteur entree={e} onFiltrer={onFiltrerAuteur} />
                </span>
                {e.motif ? (
                  <p className="mt-1 text-fg-tertiary">
                    {t("motifPrefixe")} <SearchHighlight text={e.motif} query={texte ?? ""} />
                  </p>
                ) : null}
              </TimelineItem>
            ))}
          </Timeline>
        </section>
      ))}
    </div>
  );
}
