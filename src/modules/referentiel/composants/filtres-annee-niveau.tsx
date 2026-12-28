"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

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
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const options = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const valeurNiveau = niveauId === undefined ? (tousLesNiveaux ? TOUS : "") : String(niveauId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={anneeId === undefined ? "" : String(anneeId)}
        onValueChange={(v) => onChoisirAnnee(Number(v))}
      >
        <SelectTrigger className="w-56" aria-label={t("anneeAcademique")}>
          <SelectValue placeholder={t("choisirAnnee")} />
        </SelectTrigger>
        <SelectContent>
          {annees.map((a) => (
            <SelectItem key={a.id} value={String(a.id)}>
              {a.code} · {texte(STATUT_ANNEE[a.statut].libelle)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={valeurNiveau}
        onValueChange={(v) => onChoisirNiveau(v === TOUS ? undefined : Number(v))}
      >
        <SelectTrigger className="w-64" aria-label={t("niveau")}>
          <SelectValue placeholder={t("choisirNiveau")} />
        </SelectTrigger>
        <SelectContent>
          {tousLesNiveaux ? <SelectItem value={TOUS}>{t("tousNiveaux")}</SelectItem> : null}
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
