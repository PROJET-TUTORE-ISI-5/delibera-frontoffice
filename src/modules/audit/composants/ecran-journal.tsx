"use client";

import { Download, ShieldCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useMemo, useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/lib/api/client";

import {
  aDesFiltres,
  versParametresApi,
  versRecherche,
  type EtatJournal,
  type FiltresJournal,
  type VueJournal,
} from "../filtres";
import { nombreEntrees } from "../libelles";
import type { ActionVue, DetailEntreeAudit, PageEntrees } from "../types";
import { ChronologieJournal } from "./chronologie-journal";
import { FicheEntree } from "./fiche-entree";
import { FiltresJournalBarre } from "./filtres-journal";
import { PaginationJournal } from "./pagination-journal";
import { TableauJournal } from "./tableau-journal";

/**
 * CU11 – écran « Journal d'audit » (SPEC.md § 3), en lecture seule : aucun bouton ne modifie ni ne
 * supprime une entrée. Filtres, page, vue et entrée ouverte vivent dans l'adresse : le serveur
 * relit le journal à chaque changement. Pour l'administrateur de la plateforme, l'API ne renvoie que
 * le journal de la plateforme (entrées sans école) : seuls les textes changent.
 */
export function EcranJournal({
  etat,
  resultat,
  actions,
  detail,
  fuseau,
  plateforme = false,
}: {
  etat: EtatJournal;
  resultat: { ok: true; page: PageEntrees } | { ok: false; message: string };
  actions: ActionVue[];
  detail?: DetailEntreeAudit;
  fuseau: string;
  /** Compte sans école : administrateur de la plateforme. */
  plateforme?: boolean;
}) {
  const router = useRouter();
  const chemin = usePathname();
  const [navigation, naviguer] = useTransition();

  const aller = useCallback(
    (suivant: EtatJournal) =>
      naviguer(() => router.replace(`${chemin}${versRecherche(suivant)}`, { scroll: false })),
    [chemin, router],
  );

  /** Nouveaux filtres : retour à la première page, détail fermé. */
  const filtrer = useCallback(
    (filtres: FiltresJournal) => aller({ ...etat, filtres, page: 1, entree: undefined }),
    [aller, etat],
  );

  const page = resultat.ok ? resultat.page : undefined;
  const entrees = useMemo(() => page?.content ?? [], [page]);
  const auteurs = useMemo(() => {
    const noms = new Map<number, string>();
    for (const e of [...entrees, ...(detail ? [detail.entree] : [])]) {
      if (e.utilisateurId !== null && e.auteur) noms.set(e.utilisateurId, e.auteur);
    }
    return noms;
  }, [entrees, detail]);

  const ouvrir = (id: number) => aller({ ...etat, entree: id });
  const filtrerAuteur = (utilisateurId: number) => filtrer({ ...etat.filtres, utilisateurId });
  const total = page?.totalElements ?? 0;
  const lien = api.url("/journal-audit/export", versParametresApi(etat.filtres));

  return (
    <div className="flex flex-col gap-5" aria-busy={navigation || undefined}>
      <PageHeader
        title="Journal d’audit"
        description={
          plateforme
            ? "Écoles créées, modifiées ou suspendues, connexions et refus d’accès de la plateforme."
            : "Modifications, connexions et refus d’accès de l’école."
        }
        actions={
          total > 0 ? (
            <a href={lien} download className={buttonVariants({ variant: "secondary" })}>
              <Download />
              Exporter (Excel)
            </a>
          ) : (
            <Button disabled>
              <Download />
              Exporter (Excel)
            </Button>
          )
        }
      />

      <Alert variant="info" icon={<ShieldCheck />}>
        <AlertDescription>
          Le journal est en lecture seule : aucune entrée ne peut être modifiée ni supprimée.
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <FiltresJournalBarre
          filtres={etat.filtres}
          actions={actions}
          auteurs={auteurs}
          fuseau={fuseau}
          onChange={filtrer}
        />
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="Présentation du journal"
          value={etat.vue}
          onValueChange={(v) => v && aller({ ...etat, vue: v as VueJournal })}
        >
          <ToggleGroupItem value="tableau">Tableau</ToggleGroupItem>
          <ToggleGroupItem value="chronologie">Chronologie</ToggleGroupItem>
        </ToggleGroup>
      </div>

      {!resultat.ok ? (
        <Alert variant="warning">
          <AlertDescription>{resultat.message}</AlertDescription>
        </Alert>
      ) : entrees.length === 0 ? (
        <EmptyState
          title="Aucune entrée"
          description={
            aDesFiltres(etat.filtres)
              ? "Aucune entrée ne correspond à ces filtres."
              : plateforme
                ? "Le journal de la plateforme est encore vide."
                : "Le journal de l’école est encore vide."
          }
          action={
            aDesFiltres(etat.filtres) ? (
              <Button onClick={() => filtrer({})}>Effacer les filtres</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-sm text-fg-tertiary" role="status">
            {nombreEntrees(total)}
          </p>
          {etat.vue === "tableau" ? (
            <TableauJournal
              entrees={entrees}
              texte={etat.filtres.texte}
              fuseau={fuseau}
              onOuvrir={ouvrir}
              onFiltrerAuteur={filtrerAuteur}
            />
          ) : (
            <ChronologieJournal
              entrees={entrees}
              texte={etat.filtres.texte}
              fuseau={fuseau}
              onOuvrir={ouvrir}
              onFiltrerAuteur={filtrerAuteur}
            />
          )}
          {page ? (
            <PaginationJournal
              page={page.number + 1}
              totalPages={page.totalPages}
              totalElements={page.totalElements}
              onPage={(p) => aller({ ...etat, page: p, entree: undefined })}
            />
          ) : null}
        </>
      )}

      <Sheet
        open={etat.entree !== undefined}
        onOpenChange={(ouvert) => !ouvert && aller({ ...etat, entree: undefined })}
      >
        <SheetContent className="sm:max-w-lg">
          <FicheEntree
            detail={detail?.entree.id === etat.entree ? detail : undefined}
            chargement={navigation && detail?.entree.id !== etat.entree}
            fuseau={fuseau}
            onOuvrir={ouvrir}
            onFiltrer={filtrer}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
