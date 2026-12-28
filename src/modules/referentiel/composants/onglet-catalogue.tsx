"use client";

import { Pencil, Plus } from "lucide-react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { traduireEntree, useTexte } from "@/i18n/texte";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";

import { parCode } from "../libelles";
import type { Catalogue, ElementCatalogueVue } from "../types";

const SECTIONS: Record<
  Catalogue,
  { titre: string; description: string; nouveau: string; vide: string; nom: string }
> = {
  ues: {
    titre: "referentiel.ecrans.sections.ues.titre",
    description: "referentiel.ecrans.sections.ues.description",
    nouveau: "referentiel.ecrans.sections.ues.nouveau",
    vide: "referentiel.ecrans.sections.ues.vide",
    nom: "referentiel.ecrans.sections.ues.nom",
  },
  ecs: {
    titre: "referentiel.ecrans.sections.ecs.titre",
    description: "referentiel.ecrans.sections.ecs.description",
    nouveau: "referentiel.ecrans.sections.ecs.nouveau",
    vide: "referentiel.ecrans.sections.ecs.vide",
    nom: "referentiel.ecrans.sections.ecs.nom",
  },
};

/**
 * Onglet « Catalogue » (CU01, lot B) : les UE et les EC de l'école, indépendants des années. Les
 * listes sont triées à l'écran (l'API ne trie pas sur le code des UE et des EC, cf. SPEC § 4).
 */
export function OngletCatalogue({
  ues,
  ecs,
  onNouveau,
  onModifier,
}: {
  ues: readonly ElementCatalogueVue[];
  ecs: readonly ElementCatalogueVue[];
  onNouveau: (catalogue: Catalogue) => void;
  onModifier: (catalogue: Catalogue, element: ElementCatalogueVue) => void;
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <SectionCatalogue
        catalogue="ues"
        elements={ues}
        onNouveau={() => onNouveau("ues")}
        onModifier={(e) => onModifier("ues", e)}
      />
      <SectionCatalogue
        catalogue="ecs"
        elements={ecs}
        onNouveau={() => onNouveau("ecs")}
        onModifier={(e) => onModifier("ecs", e)}
      />
    </div>
  );
}

function SectionCatalogue({
  catalogue,
  elements,
  onNouveau,
  onModifier,
}: {
  catalogue: Catalogue;
  elements: readonly ElementCatalogueVue[];
  onNouveau: () => void;
  onModifier: (element: ElementCatalogueVue) => void;
}) {
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const section = traduireEntree(texte, SECTIONS[catalogue]);
  const tries = useMemo(() => parCode(elements), [elements]);
  const colonnes: DataGridColumn<ElementCatalogueVue>[] = [
    { id: "code", header: t("code"), accessor: (e) => e.code, filterable: true },
    {
      id: "libelle",
      header: t("libelle"),
      accessor: (e) => e.libelle,
      cell: (e) => <span className="font-medium text-fg-primary">{e.libelle}</span>,
      filterable: true,
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("actions")}</span>,
      sortable: false,
      accessor: () => null,
      cell: (e) => (
        <Button
          variant="ghost"
          size="xs"
          aria-label={t("modifierElement", { nom: section.nom, code: e.code })}
          onClick={() => onModifier(e)}
        >
          <Pencil />
          {t("modifier")}
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{section.titre}</CardTitle>
        <CardDescription>
          {tries.length} · {section.description}
        </CardDescription>
        <CardAction>
          <Button variant="secondary" size="sm" onClick={onNouveau}>
            <Plus />
            {section.nouveau}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DataGrid
          data={tries}
          columns={colonnes}
          getRowId={(e) => String(e.id)}
          pageSize={20}
          emptyTitle={section.vide}
          emptyDescription={t("catalogueCommunToutesAnnees")}
        />
      </CardContent>
    </Card>
  );
}
