"use client";

import { Pencil, Plus } from "lucide-react";
import { useMemo } from "react";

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
    titre: "Unités d’enseignement (UE)",
    description: "Programmées dans les maquettes de chaque année.",
    nouveau: "Nouvelle UE",
    vide: "Aucune UE",
    nom: "l’UE",
  },
  ecs: {
    titre: "Éléments constitutifs (EC)",
    description: "Enseignements rattachés aux UE dans les maquettes.",
    nouveau: "Nouvel EC",
    vide: "Aucun EC",
    nom: "l’EC",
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
  const section = SECTIONS[catalogue];
  const tries = useMemo(() => parCode(elements), [elements]);
  const colonnes: DataGridColumn<ElementCatalogueVue>[] = [
    { id: "code", header: "Code", accessor: (e) => e.code, filterable: true },
    {
      id: "libelle",
      header: "Libellé",
      accessor: (e) => e.libelle,
      cell: (e) => <span className="font-medium text-fg-primary">{e.libelle}</span>,
      filterable: true,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      sortable: false,
      accessor: () => null,
      cell: (e) => (
        <Button
          variant="ghost"
          size="xs"
          aria-label={`Modifier ${section.nom} ${e.code}`}
          onClick={() => onModifier(e)}
        >
          <Pencil />
          Modifier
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
          emptyDescription="Le catalogue est commun à toutes les années de l’école."
        />
      </CardContent>
    </Card>
  );
}
