"use client";

import { Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type { Cycle, Niveau } from "../types";
import { DialogueCycle } from "./dialogue-cycle";
import { DialogueNiveau } from "./dialogue-niveau";
import { OngletStructure } from "./onglet-structure";

type Formulaire = { type: "cycle"; cycle?: Cycle } | { type: "niveau"; niveau?: Niveau } | null;

/** Onglets prévus par le SPEC ; seuls ceux du lot A sont actifs. */
const ONGLETS_A_VENIR = ["Années", "Classes", "Catalogue UE et EC", "Maquettes"];

/**
 * CU01 – écran « Référentiel académique ». Lot A : onglet « Structure » (cycles et niveaux), seules
 * routes livrées par l'API. Le cycle ouvert est dans l'adresse (?cycle=4) : il se partage et
 * survit au rechargement.
 */
export function EcranReferentiel({
  cycles,
  niveaux,
  cycleInitial,
  codeEcole,
}: {
  cycles: Cycle[];
  niveaux: Niveau[];
  /** Valeur de ?cycle= lue par la page. */
  cycleInitial?: string;
  codeEcole?: string;
}) {
  const router = useRouter();
  const chemin = usePathname();
  const [demande, setDemande] = useState<number | undefined>(() =>
    cycleInitial ? Number(cycleInitial) : undefined,
  );
  const [formulaire, setFormulaire] = useState<Formulaire>(null);

  // Identifiant inconnu ou absent : on ouvre le premier cycle.
  const cycleChoisi = cycles.find((c) => c.id === demande) ?? cycles[0];

  function choisirCycle(id: number) {
    setDemande(id);
    router.replace(`${chemin}?cycle=${id}`, { scroll: false });
  }

  function fermer() {
    setFormulaire(null);
  }

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              {codeEcole ? (
                <>
                  <BreadcrumbItem>{codeEcole}</BreadcrumbItem>
                  <BreadcrumbSeparator />
                </>
              ) : null}
              <BreadcrumbItem>Paramétrage</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Référentiel académique</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Référentiel académique"
        description="Organisation académique de l’école : cycles, niveaux et parcours"
        actions={
          <Button variant="secondary" onClick={() => setFormulaire({ type: "cycle" })}>
            <Plus />
            Nouveau cycle
          </Button>
        }
      />

      <Tabs defaultValue="structure" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <TabsList variant="underline" aria-label="Sections du référentiel">
            <TabsTrigger value="structure">Structure</TabsTrigger>
            {ONGLETS_A_VENIR.map((libelle) => (
              <TabsTrigger key={libelle} value={libelle} disabled>
                {libelle}
              </TabsTrigger>
            ))}
          </TabsList>
          <p className="text-xs text-fg-tertiary">
            Les autres onglets arriveront avec les prochaines livraisons de l’API.
          </p>
        </div>
        <TabsContent value="structure">
          <OngletStructure
            cycles={cycles}
            niveaux={niveaux}
            cycleChoisi={cycleChoisi}
            onChoisirCycle={choisirCycle}
            onNouveauCycle={() => setFormulaire({ type: "cycle" })}
            onModifierCycle={(cycle) => setFormulaire({ type: "cycle", cycle })}
            onNouveauNiveau={() => setFormulaire({ type: "niveau" })}
            onModifierNiveau={(niveau) => setFormulaire({ type: "niveau", niveau })}
          />
        </TabsContent>
      </Tabs>

      {formulaire?.type === "cycle" ? (
        <DialogueCycle
          cycle={formulaire.cycle}
          onFermer={fermer}
          onEnregistre={(id) => {
            fermer();
            choisirCycle(id);
          }}
        />
      ) : null}
      {formulaire?.type === "niveau" ? (
        <DialogueNiveau
          niveau={formulaire.niveau}
          cycleId={cycleChoisi?.id}
          cycles={cycles}
          niveaux={niveaux}
          onFermer={fermer}
          onEnregistre={(id) => {
            fermer();
            choisirCycle(id);
          }}
        />
      ) : null}
    </>
  );
}
