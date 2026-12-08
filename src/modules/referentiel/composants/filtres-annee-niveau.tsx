"use client";

import { useMemo } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { optionsNiveaux, STATUT_ANNEE } from "../libelles";
import type { AnneeVue, Niveau } from "../types";

/** Valeur du choix « Tous les niveaux » (un SelectItem ne peut pas valoir ""). */
const TOUS = "tous";

/**
 * Choix de l'année et du niveau des onglets « Classes » et « Maquettes ». L'année est partagée avec
 * l'onglet « Années » ; changer d'année recharge les données de l'année.
 */
export function FiltresAnneeNiveau({
  annees,
  anneeId,
  onChoisirAnnee,
  niveaux,
  niveauId,
  onChoisirNiveau,
  tousLesNiveaux = false,
}: {
  annees: readonly AnneeVue[];
  anneeId?: number;
  onChoisirAnnee: (id: number) => void;
  niveaux: readonly Niveau[];
  /** Identifiant du niveau, ou undefined pour « Tous les niveaux ». */
  niveauId?: number;
  onChoisirNiveau: (id: number | undefined) => void;
  /** Propose « Tous les niveaux » (classes) ; sinon un niveau est requis (maquettes). */
  tousLesNiveaux?: boolean;
}) {
  const options = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const valeurNiveau = niveauId === undefined ? (tousLesNiveaux ? TOUS : "") : String(niveauId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={anneeId === undefined ? "" : String(anneeId)}
        onValueChange={(v) => onChoisirAnnee(Number(v))}
      >
        <SelectTrigger className="w-56" aria-label="Année académique">
          <SelectValue placeholder="Choisir l’année" />
        </SelectTrigger>
        <SelectContent>
          {annees.map((a) => (
            <SelectItem key={a.id} value={String(a.id)}>
              {a.code} · {STATUT_ANNEE[a.statut].libelle}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={valeurNiveau}
        onValueChange={(v) => onChoisirNiveau(v === TOUS ? undefined : Number(v))}
      >
        <SelectTrigger className="w-64" aria-label="Niveau">
          <SelectValue placeholder="Choisir le niveau" />
        </SelectTrigger>
        <SelectContent>
          {tousLesNiveaux ? <SelectItem value={TOUS}>Tous les niveaux</SelectItem> : null}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
