"use client";

import { Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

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
import { cn } from "@/lib/utils";

import {
  filieresDuCycle,
  niveauParDefaut,
  ONGLETS,
  ongletParametre,
  type Onglet,
} from "../libelles";
import type {
  AnneeVue,
  Catalogue,
  ClasseVue,
  Cycle,
  ElementCatalogueVue,
  FiliereVue,
  MaquetteVue,
  Niveau,
  SemestreVue,
  SessionVue,
  SpecialiteVue,
} from "../types";
import { DialogueAnnee } from "./dialogue-annee";
import { DialogueClasse } from "./dialogue-classe";
import { DialogueCycle } from "./dialogue-cycle";
import { DialogueElementCatalogue } from "./dialogue-element-catalogue";
import { DialogueFiliere } from "./dialogue-filiere";
import { DialogueNiveau } from "./dialogue-niveau";
import { DialogueSemestre } from "./dialogue-semestre";
import { DialogueSession } from "./dialogue-session";
import { DialogueSpecialite } from "./dialogue-specialite";
import { EditeurMaquette } from "./editeur-maquette";
import { OngletAnnees } from "./onglet-annees";
import { OngletCatalogue } from "./onglet-catalogue";
import { OngletClasses } from "./onglet-classes";
import { OngletMaquettes } from "./onglet-maquettes";
import { OngletStructure } from "./onglet-structure";

/** Données de l'année affichée (onglets Années, Classes et Maquettes). */
export type DonneesAnnee = {
  annee: AnneeVue;
  semestres: SemestreVue[];
  sessions: SessionVue[];
  classes: ClasseVue[];
  maquettes: MaquetteVue[];
};

type Formulaire =
  | { type: "cycle"; cycle?: Cycle }
  | { type: "niveau"; niveau?: Niveau }
  | { type: "filiere"; filiere?: FiliereVue }
  | { type: "specialite"; specialite?: SpecialiteVue; filiereId?: number }
  | { type: "annee" }
  | { type: "semestre" }
  | { type: "session" }
  | { type: "classe"; classe?: ClasseVue }
  | { type: "catalogue"; catalogue: Catalogue; element?: ElementCatalogueVue }
  | { type: "maquette"; maquette?: MaquetteVue }
  | null;

const LIBELLES_ONGLETS: Record<Onglet, string> = {
  structure: "referentiel.ecrans.onglets.structure",
  annees: "referentiel.ecrans.onglets.annees",
  classes: "referentiel.ecrans.onglets.classes",
  catalogue: "referentiel.ecrans.onglets.catalogue",
  maquettes: "referentiel.ecrans.onglets.maquettes",
};

/** Paramètres de l'adresse courante, certains remplacés (undefined : retiré), en « ?a=1&b=2 ». */
function adresse(modifications: Record<string, string | undefined>): string {
  const parametres = new URLSearchParams(window.location.search);
  for (const [cle, valeur] of Object.entries(modifications)) {
    if (valeur === undefined) parametres.delete(cle);
    else parametres.set(cle, valeur);
  }
  const chaine = parametres.toString();
  return chaine ? `?${chaine}` : "";
}

/**
 * CU01 – écran « Référentiel académique » : structure (cycles, niveaux, filières, spécialités),
 * années (semestres, sessions), classes, catalogue des UE et des EC, maquettes. L'onglet, le cycle,
 * l'année et le niveau sont dans l'adresse (?onglet=maquettes&annee=2&niveau=13) : ils se partagent
 * et survivent au rechargement. Seul le changement d'année recharge des données (celles de l'année) ;
 * les autres choix se font à l'écran.
 */
export function EcranReferentiel({
  cycles,
  niveaux,
  filieres,
  specialites,
  annees,
  donneesAnnee,
  ues,
  ecs,
  ongletInitial,
  cycleInitial,
  niveauInitial,
  codeEcole,
}: {
  cycles: Cycle[];
  niveaux: Niveau[];
  filieres: FiliereVue[];
  specialites: SpecialiteVue[];
  annees: AnneeVue[];
  /** Absent quand l'école n'a pas encore d'année. */
  donneesAnnee?: DonneesAnnee;
  ues: ElementCatalogueVue[];
  ecs: ElementCatalogueVue[];
  /** Valeurs de ?onglet=, ?cycle= et ?niveau= lues par la page. */
  ongletInitial?: string;
  cycleInitial?: number;
  niveauInitial?: number;
  codeEcole?: string;
}) {
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const router = useRouter();
  const chemin = usePathname();
  const [chargement, demarrer] = useTransition();
  const [onglet, setOnglet] = useState<Onglet>(() => ongletParametre(ongletInitial ?? ""));
  const [demandeCycle, setDemandeCycle] = useState(cycleInitial);
  const [niveauId, setNiveauId] = useState(niveauInitial);
  const [formulaire, setFormulaire] = useState<Formulaire>(null);

  // Identifiant inconnu ou absent : on ouvre le premier cycle.
  const cycleChoisi = cycles.find((c) => c.id === demandeCycle) ?? cycles[0];
  const annee = donneesAnnee?.annee;
  const semestres = donneesAnnee?.semestres ?? [];
  const sessions = donneesAnnee?.sessions ?? [];
  const maquettes = donneesAnnee?.maquettes ?? [];
  const niveauMaquettes = niveauParDefaut(niveaux, maquettes, niveauId);

  /** Choix sans nouvelle donnée : l'adresse change, la page ne se recharge pas. */
  function remplacerAdresse(modifications: Record<string, string | undefined>) {
    window.history.replaceState(null, "", `${window.location.pathname}${adresse(modifications)}`);
  }

  function choisirOnglet(valeur: string) {
    const suivant = ongletParametre(valeur);
    setOnglet(suivant);
    remplacerAdresse({ onglet: suivant === "structure" ? undefined : suivant });
  }

  function choisirCycle(id: number) {
    setDemandeCycle(id);
    remplacerAdresse({ cycle: String(id) });
  }

  function choisirNiveau(id: number | undefined) {
    setNiveauId(id);
    remplacerAdresse({ niveau: id === undefined ? undefined : String(id) });
  }

  /** Changer d'année recharge ses semestres, sessions, classes et maquettes. */
  function choisirAnnee(id: number) {
    demarrer(() => {
      router.replace(`${chemin}${adresse({ annee: String(id) })}`, { scroll: false });
    });
  }

  function fermer() {
    setFormulaire(null);
  }

  const actionEnTete =
    onglet === "structure" ? (
      <Button variant="secondary" onClick={() => setFormulaire({ type: "cycle" })}>
        <Plus />
        {t("nouveauCycle")}
      </Button>
    ) : onglet === "annees" ? (
      <Button variant="secondary" onClick={() => setFormulaire({ type: "annee" })}>
        <Plus />
        {t("nouvelleAnnee")}
      </Button>
    ) : undefined;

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
              <BreadcrumbItem>{t("parametrage")}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t("referentielAcademique")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("referentielAcademique")}
        description={t("organisationAcademiqueEcoleStructure")}
        actions={actionEnTete}
      />

      <Tabs value={onglet} onValueChange={choisirOnglet} className="flex flex-col gap-4">
        <TabsList variant="underline" aria-label={t("sectionsReferentiel")}>
          {ONGLETS.map((valeur) => (
            <TabsTrigger key={valeur} value={valeur}>
              {texte(LIBELLES_ONGLETS[valeur])}
            </TabsTrigger>
          ))}
        </TabsList>
        <div
          aria-busy={chargement}
          className={cn("transition-opacity", chargement && "pointer-events-none opacity-60")}
        >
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
              filieres={filieres}
              specialites={specialites}
              onNouvelleFiliere={() => setFormulaire({ type: "filiere" })}
              onModifierFiliere={(filiere) => setFormulaire({ type: "filiere", filiere })}
              onNouvelleSpecialite={(filiere) =>
                setFormulaire({ type: "specialite", filiereId: filiere.id })
              }
              onModifierSpecialite={(specialite) =>
                setFormulaire({ type: "specialite", specialite })
              }
            />
          </TabsContent>
          <TabsContent value="annees">
            <OngletAnnees
              annees={annees}
              anneeChoisie={annee}
              semestres={semestres}
              sessions={sessions}
              onChoisirAnnee={choisirAnnee}
              onNouvelleAnnee={() => setFormulaire({ type: "annee" })}
              onAjouterSemestre={() => setFormulaire({ type: "semestre" })}
              onAjouterSession={() => setFormulaire({ type: "session" })}
            />
          </TabsContent>
          <TabsContent value="classes">
            <OngletClasses
              annees={annees}
              anneeChoisie={annee}
              classes={donneesAnnee?.classes ?? []}
              niveaux={niveaux}
              niveauId={niveauId}
              onChoisirAnnee={choisirAnnee}
              onChoisirNiveau={choisirNiveau}
              onNouvelleClasse={() => setFormulaire({ type: "classe" })}
              onModifierClasse={(classe) => setFormulaire({ type: "classe", classe })}
            />
          </TabsContent>
          <TabsContent value="catalogue">
            <OngletCatalogue
              ues={ues}
              ecs={ecs}
              onNouveau={(catalogue) => setFormulaire({ type: "catalogue", catalogue })}
              onModifier={(catalogue, element) =>
                setFormulaire({ type: "catalogue", catalogue, element })
              }
            />
          </TabsContent>
          <TabsContent value="maquettes">
            <OngletMaquettes
              annees={annees}
              anneeChoisie={annee}
              semestres={semestres}
              maquettes={maquettes}
              niveaux={niveaux}
              niveauId={niveauMaquettes}
              onChoisirAnnee={choisirAnnee}
              onChoisirNiveau={choisirNiveau}
              onNouvelleMaquette={() => setFormulaire({ type: "maquette" })}
              onModifierMaquette={(maquette) => setFormulaire({ type: "maquette", maquette })}
            />
          </TabsContent>
        </div>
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
      {formulaire?.type === "filiere" ? (
        <DialogueFiliere
          filiere={formulaire.filiere}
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
      {formulaire?.type === "specialite" ? (
        <DialogueSpecialite
          specialite={formulaire.specialite}
          filiereId={formulaire.filiereId}
          filieres={cycleChoisi ? filieresDuCycle(filieres, cycleChoisi.id) : filieres}
          onFermer={fermer}
        />
      ) : null}
      {formulaire?.type === "annee" ? (
        <DialogueAnnee
          onFermer={fermer}
          onEnregistre={(id) => {
            fermer();
            choisirAnnee(id);
          }}
        />
      ) : null}
      {formulaire?.type === "semestre" && annee ? (
        <DialogueSemestre
          annee={annee}
          rangPropose={Math.max(0, ...semestres.map((s) => s.rang)) + 1}
          onFermer={fermer}
        />
      ) : null}
      {formulaire?.type === "session" && annee ? (
        <DialogueSession
          annee={annee}
          typesDefinis={sessions.map((s) => s.type)}
          onFermer={fermer}
        />
      ) : null}
      {formulaire?.type === "classe" && annee ? (
        <DialogueClasse
          classe={formulaire.classe}
          annee={annee}
          niveauId={niveauId}
          niveaux={niveaux}
          filieres={filieres}
          specialites={specialites}
          onFermer={fermer}
        />
      ) : null}
      {formulaire?.type === "catalogue" ? (
        <DialogueElementCatalogue
          catalogue={formulaire.catalogue}
          element={formulaire.element}
          onFermer={fermer}
        />
      ) : null}
      {formulaire?.type === "maquette" && annee ? (
        <EditeurMaquette
          maquette={formulaire.maquette}
          annee={annee}
          niveauId={niveauMaquettes}
          semestres={semestres}
          niveaux={niveaux}
          filieres={filieres}
          specialites={specialites}
          ues={ues}
          ecs={ecs}
          onFermer={fermer}
        />
      ) : null}
    </>
  );
}
