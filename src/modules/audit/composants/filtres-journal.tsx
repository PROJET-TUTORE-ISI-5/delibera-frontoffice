"use client";

import { useEffect, useState } from "react";

import { DatePicker } from "@/components/ui/date-picker";
import { ActiveFilters, FilterBar, FilterSearch } from "@/components/ui/filter";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";

import { depuisJour, versJour, type FiltresJournal } from "../filtres";
import { filtresActifs, retirerFiltre } from "../libelles";
import type { ActionVue, CategorieAction } from "../types";

/** Délai avant de lancer la recherche pendant la frappe. */
const DELAI_RECHERCHE_MS = 400;

const LIBELLE_CATEGORIE: Record<CategorieAction, string> = {
  SECURITE: "Sécurité",
  NOTE: "Notes",
  DELIBERATION: "Délibération",
  AUTRE: "Autre",
};

/**
 * Filtres du journal (SPEC.md § 3) : période, action, recherche libre, et étiquettes des filtres
 * posés (dont l'auteur, l'objet et la délibération, posés depuis le tableau ou le détail).
 */
export function FiltresJournalBarre({
  filtres,
  actions,
  auteurs,
  fuseau,
  onChange,
}: {
  filtres: FiltresJournal;
  actions: ActionVue[];
  auteurs: ReadonlyMap<number, string>;
  fuseau: string;
  onChange: (filtres: FiltresJournal) => void;
}) {
  const [texte, setTexte] = useState(filtres.texte ?? "");
  const [texteApplique, setTexteApplique] = useState(filtres.texte ?? "");

  // L'adresse a changé (retour arrière, étiquette retirée) : la saisie suit.
  if ((filtres.texte ?? "") !== texteApplique) {
    setTexteApplique(filtres.texte ?? "");
    setTexte(filtres.texte ?? "");
  }

  useEffect(() => {
    if (texte.trim() === (filtres.texte ?? "")) return;
    const minuterie = setTimeout(
      () => onChange({ ...filtres, texte: texte.trim() || undefined }),
      DELAI_RECHERCHE_MS,
    );
    return () => clearTimeout(minuterie);
  }, [texte, filtres, onChange]);

  const du = depuisJour(filtres.du);
  const au = depuisJour(filtres.au);
  const actifs = filtresActifs(filtres, actions, auteurs, fuseau);

  return (
    <div className="flex flex-col gap-3">
      <FilterBar>
        <FilterSearch
          value={texte}
          onValueChange={setTexte}
          placeholder="Rechercher (objet, motif, auteur)…"
          className="w-72"
        />
        <div className="flex items-center gap-2">
          <Label htmlFor="journal-du">Du</Label>
          <DatePicker
            key={`du-${filtres.du ?? ""}`}
            id="journal-du"
            value={du}
            placeholder="Début"
            onValueChange={(d) => onChange({ ...filtres, du: d ? versJour(d) : undefined })}
            calendarProps={au ? { disabled: { after: au } } : undefined}
          />
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="journal-au">Au</Label>
          <DatePicker
            key={`au-${filtres.au ?? ""}`}
            id="journal-au"
            value={au}
            placeholder="Fin"
            onValueChange={(d) => onChange({ ...filtres, au: d ? versJour(d) : undefined })}
            calendarProps={du ? { disabled: { before: du } } : undefined}
          />
        </div>
        <SelectMenu
          label="Action"
          allLabel="Toutes"
          value={filtres.action ?? ""}
          onValueChange={(code) => onChange({ ...filtres, action: code || undefined })}
          options={actions.map((a) => ({
            value: a.code,
            label: a.libelle,
            description: LIBELLE_CATEGORIE[a.categorie],
          }))}
        />
      </FilterBar>
      {actifs.length > 0 ? (
        <ActiveFilters
          filters={actifs}
          onRemove={(id) => onChange(retirerFiltre(filtres, id as (typeof actifs)[number]["id"]))}
          onClear={() => onChange({})}
        />
      ) : null}
    </div>
  );
}
