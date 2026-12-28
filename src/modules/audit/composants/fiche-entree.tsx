"use client";

import { Filter } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  SheetBody,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { cn } from "@/lib/utils";

import type { FiltresJournal } from "../filtres";
import { comparerValeurs, TON_CATEGORIE } from "../libelles";
import type { DetailEntreeAudit } from "../types";
import { BadgeAction } from "./badge-action";

/**
 * Contenu du panneau de détail d'une entrée (SPEC.md § 3), en lecture seule : informations,
 * valeurs avant et après champ par champ, motif, historique de l'objet. Les boutons du pied
 * filtrent le journal sur l'objet, l'auteur ou la délibération.
 */
export function FicheEntree({
  detail,
  chargement,
  fuseau,
  onOuvrir,
  onFiltrer,
}: {
  detail?: DetailEntreeAudit;
  chargement: boolean;
  fuseau: string;
  onOuvrir: (id: number) => void;
  onFiltrer: (filtres: FiltresJournal) => void;
}) {
  const texte = useTexte();
  const { formaterDateHeure } = useFormatage();
  const t = useTranslations("audit.ecrans");
  if (chargement || !detail) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detailEntree")}</SheetTitle>
          <SheetDescription className="sr-only">{t("entreeJournalAudit")}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          {chargement ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-24" />
              <Skeleton className="h-40" />
            </div>
          ) : (
            <EmptyState
              title={t("entreeIntrouvable")}
              description={t("entreeExisteOuAppartient")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const { entree, historique } = detail;
  const lignes = comparerValeurs(detail.ancienneValeur, detail.nouvelleValeur);
  const aDesValeurs = detail.ancienneValeur !== null || detail.nouvelleValeur !== null;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{entree.libelleAction}</SheetTitle>
        <SheetDescription>{formaterDateHeure(entree.dateAction, fuseau)}</SheetDescription>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-6 pb-5">
        <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
          <dt className="text-fg-tertiary">{t("action")}</dt>
          <dd>
            <BadgeAction entree={entree} />
          </dd>
          <dt className="text-fg-tertiary">{t("utilisateur")}</dt>
          <dd>{entree.auteur ?? t("nonIdentifie")}</dd>
          <dt className="text-fg-tertiary">{t("adresseIp")}</dt>
          <dd className="tabular-nums">{entree.adresseIp ?? "—"}</dd>
          <dt className="text-fg-tertiary">{t("objet")}</dt>
          <dd>
            {entree.entite
              ? `${entree.entite}${entree.entiteId !== null ? ` n° ${entree.entiteId}` : ""}`
              : "—"}
          </dd>
          {entree.deliberationId !== null ? (
            <>
              <dt className="text-fg-tertiary">{t("deliberation")}</dt>
              <dd>n° {entree.deliberationId}</dd>
            </>
          ) : null}
          <dt className="text-fg-tertiary">{t("resume")}</dt>
          <dd>{entree.resume ?? "—"}</dd>
          <dt className="text-fg-tertiary">{t("motif")}</dt>
          <dd>{entree.motif ?? "—"}</dd>
        </dl>

        {aDesValeurs ? (
          <section aria-labelledby="valeurs" className="flex flex-col gap-2">
            <h3 id="valeurs" className="text-sm font-semibold">
              {t("valeurs")}
            </h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-fg-tertiary">
                  <th scope="col" className="py-1 pr-2 font-medium">
                    {t("champ")}
                  </th>
                  <th scope="col" className="py-1 pr-2 font-medium">
                    {t("avant")}
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    {t("apres")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.champ} className="border-t border-border-divider align-top">
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal text-fg-secondary">
                      {texte(l.champ)}
                    </th>
                    <td className="py-1.5 pr-2 break-all text-fg-tertiary">{l.avant}</td>
                    <td className={cn("py-1.5 break-all", l.change && "font-medium")}>
                      {l.apres}
                      {l.change ? <span className="sr-only"> {t("modifie")}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {entree.entite && historique.length > 0 ? (
          <section aria-labelledby="historique" className="flex flex-col gap-2">
            <h3 id="historique" className="text-sm font-semibold">
              {t("historiqueObjet")}
            </h3>
            <Timeline>
              {historique.map((h) => (
                <TimelineItem
                  key={h.id}
                  tone={TON_CATEGORIE[h.categorieAction]}
                  time={formaterDateHeure(h.dateAction, fuseau)}
                  title={
                    h.id === entree.id ? (
                      <span aria-current="true">
                        {t("entree", { libelleAction: h.libelleAction })}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOuvrir(h.id)}
                        className="cursor-pointer text-left hover:underline focus-visible:underline focus-visible:outline-none"
                      >
                        {h.libelleAction}
                      </button>
                    )
                  }
                >
                  {h.auteur ?? t("nonIdentifie")}
                </TimelineItem>
              ))}
            </Timeline>
          </section>
        ) : null}
      </SheetBody>
      <SheetFooter className="flex-wrap justify-start">
        {entree.entite ? (
          <Button
            size="sm"
            onClick={() =>
              onFiltrer({
                entite: entree.entite ?? undefined,
                entiteId: entree.entiteId ?? undefined,
              })
            }
          >
            <Filter />
            {t("actionsCetObjet")}
          </Button>
        ) : null}
        {entree.utilisateurId !== null ? (
          <Button
            size="sm"
            onClick={() => onFiltrer({ utilisateurId: entree.utilisateurId ?? undefined })}
          >
            <Filter />
            {t("actionsCetAuteur")}
          </Button>
        ) : null}
        {entree.deliberationId !== null ? (
          <Button
            size="sm"
            onClick={() => onFiltrer({ deliberationId: entree.deliberationId ?? undefined })}
          >
            <Filter />
            {t("actionsDeliberation")}
          </Button>
        ) : null}
      </SheetFooter>
    </>
  );
}
