"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { corriger, lireLignes } from "../api";
import { erreurImport, type ErreurImport } from "../erreurs";
import type { ApercuImport, LigneCorrigee, PageLignes } from "../types";

/**
 * Lignes de l'aperçu, 50 par page, corrections appliquées (décision 0049 de l'API). Toute cellule
 * se corrige en place : l'API recontrôle les lignes et rend l'aperçu mis à jour. Le client ne
 * contrôle aucune valeur. Les cases cochées excluent des lignes, comme avant.
 */
export function TableauLignes({
  apercu,
  correspondance,
  cochees,
  onCochees,
  onApercu,
  onErreur,
  fictif = false,
}: {
  apercu: ApercuImport;
  /** Correspondance choisie, ou vide : celle proposée par l'aperçu. */
  correspondance: Record<string, string>;
  cochees: string[];
  onCochees: (ids: string[]) => void;
  /** Aperçu recontrôlé après une correction. */
  onApercu: (apercu: ApercuImport) => void;
  onErreur: (erreur: ErreurImport | undefined) => void;
  fictif?: boolean;
}) {
  const tx = useTranslations("importation.ecrans");
  const [anomaliesSeules, setAnomaliesSeules] = useState(apercu.anomalies.length > 0);
  const [page, setPage] = useState(0);
  /** Augmente après chaque correction : relit la page courante. */
  const [version, setVersion] = useState(0);
  const [lignes, setLignes] = useState<PageLignes | undefined>();
  const [chargement, setChargement] = useState(true);
  const [edition, setEdition] = useState<{ ligne: number; colonne: number } | undefined>();
  const [enregistrement, setEnregistrement] = useState(false);
  const cleCorrespondance = JSON.stringify(correspondance);

  useEffect(() => {
    let actif = true;
    lireLignes(
      apercu.id,
      { page, anomalies: anomaliesSeules, correspondance: JSON.parse(cleCorrespondance) },
      fictif,
    )
      .then((resultat) => {
        if (actif) setLignes(resultat);
      })
      // Un 404 signale, comme à la validation, un aperçu expiré.
      .catch((e: unknown) => {
        if (actif) onErreur(erreurImport(e, "validation"));
      })
      .finally(() => {
        if (actif) setChargement(false);
      });
    return () => {
      actif = false;
    };
  }, [apercu.id, page, anomaliesSeules, cleCorrespondance, fictif, version, onErreur]);

  function changerPage(suivante: number) {
    setChargement(true);
    setPage(suivante);
  }

  async function enregistrer(ligne: LigneCorrigee, colonne: number, valeur: string) {
    setEdition(undefined);
    if (valeur === (ligne.valeurs[colonne] ?? "")) return;
    setEnregistrement(true);
    try {
      onApercu(
        await corriger(
          apercu.id,
          [{ ligne: ligne.numero, colonne, valeur }],
          JSON.parse(cleCorrespondance),
          fictif,
        ),
      );
      onErreur(undefined);
      setVersion((v) => v + 1);
    } catch (e) {
      onErreur(erreurImport(e, "validation"));
    } finally {
      setEnregistrement(false);
    }
  }

  const colonnes: DataGridColumn<LigneCorrigee>[] = [
    { id: "numero", header: tx("ligne"), accessor: (l) => l.numero, numeric: true },
    ...apercu.colonnesFichier.map((entete, i) => ({
      id: `c${i}`,
      header: entete,
      accessor: (l: LigneCorrigee) => l.valeurs[i] ?? "",
      cell: (l: LigneCorrigee) => (
        <Cellule
          ligne={l}
          colonne={i}
          entete={entete}
          enEdition={edition?.ligne === l.numero && edition.colonne === i}
          desactivee={enregistrement}
          enAnomalie={l.anomalies.some((a) => a.colonne === colonneModele(apercu, entete))}
          onEditer={() => setEdition({ ligne: l.numero, colonne: i })}
          onAnnuler={() => setEdition(undefined)}
          onValider={(v) => enregistrer(l, i, v)}
        />
      ),
    })),
    {
      id: "anomalies",
      header: tx("anomalies"),
      accessor: (l) => l.anomalies.map((a) => a.message).join(" "),
      cell: (l) =>
        l.anomalies.length > 0 ? (
          <span className="text-xs text-status-danger">
            {l.anomalies.map((a) => a.message).join(" ")}
          </span>
        ) : (
          <span className="text-xs text-fg-tertiary">—</span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-tertiary">{tx("cliquezCelluleCorriger")}</p>
        <label className="flex items-center gap-2 text-sm text-fg-secondary">
          <Switch
            checked={anomaliesSeules}
            onCheckedChange={(v) => {
              setAnomaliesSeules(v);
              changerPage(0);
            }}
          />
          {tx("lignesAnomalieSeulement")}
        </label>
      </div>
      <DataGrid<LigneCorrigee>
        data={lignes?.content ?? []}
        columns={colonnes}
        getRowId={(l) => String(l.numero)}
        selectable
        selected={cochees}
        onSelectedChange={onCochees}
        maxHeight={420}
        emptyTitle={chargement ? tx("chargement") : tx("aucuneLigneAnomalie")}
      />
      {lignes && lignes.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-fg-tertiary">
          <span>{tx("pageSur", { page: lignes.number + 1, total: lignes.totalPages })}</span>
          <Button
            variant="ghost"
            size="sm"
            aria-label={tx("pagePrecedente")}
            disabled={page === 0 || chargement}
            onClick={() => changerPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={tx("pageSuivante")}
            disabled={page + 1 >= lignes.totalPages || chargement}
            onClick={() => changerPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Colonne du modèle lue dans cet en-tête du fichier, pour repérer les cellules en anomalie. */
function colonneModele(apercu: ApercuImport, entete: string): string | undefined {
  return Object.entries(apercu.correspondance).find(([, e]) => e === entete)?.[0];
}

function Cellule({
  ligne,
  colonne,
  entete,
  enEdition,
  desactivee,
  enAnomalie,
  onEditer,
  onAnnuler,
  onValider,
}: {
  ligne: LigneCorrigee;
  colonne: number;
  entete: string;
  enEdition: boolean;
  desactivee: boolean;
  enAnomalie: boolean;
  onEditer: () => void;
  onAnnuler: () => void;
  onValider: (valeur: string) => void;
}) {
  const tx = useTranslations("importation.ecrans");
  const valeur = ligne.valeurs[colonne] ?? "";
  const fichier = ligne.valeursFichier[String(colonne)];
  const corrigee = fichier !== undefined;
  const nom = tx("celluleLigne", { colonne: entete, ligne: ligne.numero });
  // Entrée puis perte du focus : une seule correction envoyée.
  const envoyee = useRef(false);
  function valider(v: string) {
    if (envoyee.current) return;
    envoyee.current = true;
    onValider(v);
  }
  if (enEdition) {
    return (
      <input
        autoFocus
        defaultValue={valeur}
        aria-label={nom}
        maxLength={1000}
        className="h-7 w-full min-w-24 rounded-(--radius-input) border border-brand-blue bg-bg-surface px-2 text-sm text-fg-primary outline-none"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Enter") valider(e.currentTarget.value);
          if (e.key === "Escape") onAnnuler();
        }}
        onBlur={(e) => valider(e.currentTarget.value)}
      />
    );
  }
  return (
    <button
      type="button"
      disabled={desactivee}
      aria-label={tx("corrigerCellule", { nom })}
      title={corrigee ? tx("valeurFichier", { valeur: fichier || "∅" }) : undefined}
      onClick={(e) => {
        e.stopPropagation();
        envoyee.current = false;
        onEditer();
      }}
      className={cn(
        "-mx-1 min-h-6 w-full min-w-12 rounded px-1 text-left outline-none hover:bg-black/5 focus-visible:shadow-(--shadow-focus) dark:hover:bg-white/8",
        corrigee && "bg-brand-blue-tint font-medium text-brand-blue",
        enAnomalie && !corrigee && "bg-status-danger-soft text-status-danger",
      )}
    >
      {valeur || <span className="text-fg-tertiary">∅</span>}
    </button>
  );
}
