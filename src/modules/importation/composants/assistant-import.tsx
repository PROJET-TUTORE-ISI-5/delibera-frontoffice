"use client";

import { Download, FileUp, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { FileField } from "@/components/ui/file-field";
import { Input } from "@/components/ui/input";
import { List, ListItem } from "@/components/ui/list-item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Stepper } from "@/components/ui/stepper";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { formaterDateHeure } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { analyser, urlModele, valider } from "../api";
import { erreurImport, type ErreurImport } from "../erreurs";
import { nombre, TYPES, unite } from "../libelles";
import {
  correspondanceModifiee,
  derniereLigne,
  estExpire,
  lireNumeros,
  synthese,
} from "../selection";
import type { AnomalieVue, ApercuImport, LigneApercu, RapportImport, TypeDonnees } from "../types";

/**
 * Assistant d'import en quatre étapes (CU03, CU07 ; maquette 3, Figma « Écrans – Import des
 * données »). Le client n'interprète aucune ligne : l'API rend l'aperçu, recontrôle tout à la
 * validation et décide. Rien n'est enregistré avant « Importer » (étape 4).
 */

const ETAPES = [
  { title: "Type de données" },
  { title: "Fichier" },
  { title: "Contrôle" },
  { title: "Validation" },
];

/** Un SelectItem ne peut pas valoir "" : colonne du modèle sans en-tête du fichier. */
const AUCUNE = "__aucune__";

export type AnneeOuverte = { id: number; code: string };

export function AssistantImport({
  annees,
  typesPermis,
  typeInitial,
  fictif = false,
  fuseau,
}: {
  /** Années ouvertes de l'école, la plus récente d'abord. */
  annees: AnneeOuverte[];
  /** Types que l'utilisateur peut importer (DONNEES_IMPORTER, RATTRAPAGE_SAISIR). */
  typesPermis: TypeDonnees[];
  typeInitial?: TypeDonnees;
  fictif?: boolean;
  /** Fuseau de l'école, pour l'échéance de l'aperçu. */
  fuseau?: string;
}) {
  const [etape, setEtape] = useState(0);
  const section = useRef<HTMLElement>(null);
  const premierRendu = useRef(true);
  // À chaque étape, ramener le haut de l'assistant (titre de l'étape) à l'écran.
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    section.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [etape]);
  const [type, setType] = useState<TypeDonnees | undefined>(
    typeInitial && typesPermis.includes(typeInitial) ? typeInitial : typesPermis[0],
  );
  const [anneeId, setAnneeId] = useState<number | undefined>(annees[0]?.id);
  const [fichier, setFichier] = useState<File | undefined>();
  const [apercu, setApercu] = useState<ApercuImport | undefined>();
  const [correspondance, setCorrespondance] = useState<Record<string, string>>({});
  const [cochees, setCochees] = useState<string[]>([]);
  const [saisie, setSaisie] = useState("");
  const [rapport, setRapport] = useState<RapportImport | undefined>();
  const [erreur, setErreur] = useState<ErreurImport | undefined>();
  const [enCours, setEnCours] = useState(false);

  const annee = annees.find((a) => a.id === anneeId);
  const numeros = useMemo(
    () => (apercu ? lireNumeros(saisie, derniereLigne(apercu)) : { numeros: [], refuses: [] }),
    [apercu, saisie],
  );
  const exclues = useMemo(
    () => [...new Set([...cochees.map(Number), ...numeros.numeros])].sort((a, b) => a - b),
    [cochees, numeros],
  );
  const compte = apercu ? synthese(apercu, exclues) : undefined;
  const modifiee = apercu ? correspondanceModifiee(apercu.correspondance, correspondance) : false;

  /** Retour à l'étape « Fichier », en gardant le type et l'année (aperçu expiré, refusé…). */
  function reprendre() {
    setApercu(undefined);
    setRapport(undefined);
    setCochees([]);
    setSaisie("");
    setEtape(1);
  }

  function recommencer() {
    reprendre();
    setFichier(undefined);
    setErreur(undefined);
    setEtape(0);
  }

  async function analyserFichier() {
    if (!fichier || !type || !anneeId) return;
    setEnCours(true);
    setErreur(undefined);
    try {
      const resultat = await analyser(fichier, type, anneeId, fictif);
      setApercu(resultat);
      setCorrespondance({ ...resultat.correspondance });
      setCochees([]);
      setSaisie("");
      setEtape(2);
    } catch (e) {
      setErreur(erreurImport(e, "analyse"));
    } finally {
      setEnCours(false);
    }
  }

  async function importer() {
    if (!apercu || !type) return;
    if (estExpire(apercu.expireLe)) {
      setErreur({
        message: "Cet aperçu a expiré (24 heures) : téléversez à nouveau le fichier.",
        reprendre: true,
      });
      return;
    }
    setEnCours(true);
    setErreur(undefined);
    try {
      const resultat = await valider(
        apercu.id,
        { correspondance: modifiee ? correspondance : {}, lignesExclues: exclues },
        fictif,
      );
      setRapport(resultat);
      setEtape(4);
      toast.success("Import terminé", {
        description: `${nombre(resultat.importees)} ${unite(type, resultat.importees)} importée(s) · ${nombre(resultat.exclues)} exclue(s)`,
      });
    } catch (e) {
      setErreur(erreurImport(e, "validation"));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section
      ref={section}
      aria-label="Assistant d’import"
      className="flex flex-col gap-6 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)"
    >
      <Stepper steps={ETAPES} current={etape} />
      <hr className="border-border-divider" />

      {erreur ? (
        <Alert variant="danger">
          <AlertTitle>{erreur.reprendre ? "Aperçu indisponible" : "Import impossible"}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>{erreur.message}</span>
            <span className="flex flex-wrap gap-3">
              {erreur.reprendre ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setErreur(undefined);
                    reprendre();
                  }}
                >
                  Téléverser à nouveau le fichier
                </Button>
              ) : null}
              {erreur.referentiel ? (
                <Link href={ROUTES.referentiel} className="font-medium underline">
                  Ouvrir le référentiel académique
                </Link>
              ) : null}
              {erreur.modele && type ? (
                <a href={urlModele(type)} className="font-medium underline">
                  Télécharger le modèle
                </a>
              ) : null}
            </span>
          </AlertDescription>
        </Alert>
      ) : null}

      {etape === 0 ? (
        <EtapeType
          annees={annees}
          typesPermis={typesPermis}
          type={type}
          onType={setType}
          anneeId={anneeId}
          onAnnee={setAnneeId}
          onContinuer={() => {
            setErreur(undefined);
            setEtape(1);
          }}
        />
      ) : null}

      {etape === 1 && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre={`Déposez le fichier : ${TYPES[type].libelle.toLowerCase()}`}
            description={`Année ${annee?.code ?? ""} · fichier .xlsx ou .csv (UTF-8), 10 Mo au plus. Rien n’est enregistré à cette étape.`}
          />
          <FileField
            accept=".xlsx,.csv"
            maxSizeMb={10}
            value={fichier ? [fichier] : []}
            onChange={(fichiers) => setFichier(fichiers[0])}
            hint=".xlsx ou .csv (UTF-8) · 10 Mo au plus"
          />
          <div className="flex flex-wrap gap-2">
            <a
              href={urlModele(type, "XLSX")}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <Download />
              Modèle .xlsx
            </a>
            <a
              href={urlModele(type, "CSV")}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Modèle .csv
            </a>
          </div>
          <Actions>
            <Button
              variant="secondary"
              onClick={() => {
                setErreur(undefined);
                setEtape(0);
              }}
            >
              Retour
            </Button>
            <Button onClick={analyserFichier} disabled={!fichier} loading={enCours}>
              <FileUp />
              Analyser le fichier
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 2 && apercu && compte && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre={`Contrôle de ${apercu.nomFichier}`}
            description={`${nombre(apercu.nbLignes)} lignes lues. Une ligne en anomalie n’est jamais importée ; vous pouvez en exclure d’autres. Aperçu conservé jusqu’au ${formaterDateHeure(`${apercu.expireLe}Z`, fuseau)}.`}
          />
          {apercu.dejaImporte ? (
            <Alert variant="warning">
              <AlertTitle>Ce fichier a déjà été importé</AlertTitle>
              <AlertDescription>
                Un fichier identique figure dans l’historique. Rien n’est écrasé : une valeur
                différente remplace l’ancienne, qui reste conservée.
              </AlertDescription>
            </Alert>
          ) : null}
          {apercu.colonnesManquantes.length > 0 ? (
            <Alert variant="danger">
              <AlertTitle>Colonnes obligatoires sans correspondance</AlertTitle>
              <AlertDescription>
                {apercu.colonnesManquantes.join(", ")} : choisissez-les dans l’onglet «
                Correspondance des colonnes ».
              </AlertDescription>
            </Alert>
          ) : null}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard value={nombre(compte.lues)} label="Lignes lues" />
            <StatCard
              value={nombre(compte.enAnomalie)}
              label="En anomalie"
              tone="danger"
              hint="Jamais importées"
            />
            <StatCard
              value={nombre(compte.exclues)}
              label="Exclues"
              tone="warning"
              hint="Par vous"
            />
            <StatCard value={nombre(compte.aImporter)} label="À importer" tone="success" />
          </div>
          <Tabs defaultValue="anomalies">
            <TabsList variant="underline">
              <TabsTrigger value="anomalies">
                Anomalies ({nombre(apercu.anomalies.length)})
              </TabsTrigger>
              <TabsTrigger value="lignes">Premières lignes</TabsTrigger>
              <TabsTrigger value="colonnes">Correspondance des colonnes</TabsTrigger>
            </TabsList>
            <TabsContent value="anomalies" className="pt-4">
              <TableauAnomalies
                anomalies={apercu.anomalies}
                vide="Aucune anomalie avec la correspondance proposée."
              />
            </TabsContent>
            <TabsContent value="lignes" className="flex flex-col gap-4 pt-4">
              <p className="text-sm text-fg-tertiary">
                Cochez les lignes à ne pas importer. Seules les 20 premières lignes du fichier sont
                affichées : saisissez les autres numéros ci-dessous.
              </p>
              <DataGrid<LigneApercu>
                data={apercu.premieresLignes}
                columns={colonnesLignes(apercu.colonnesFichier)}
                getRowId={(l) => String(l.numero)}
                selectable
                selected={cochees}
                onSelectedChange={setCochees}
                maxHeight={420}
              />
              <Field invalid={numeros.refuses.length > 0}>
                <FieldLabel htmlFor="lignes-exclues">Autres lignes à exclure</FieldLabel>
                <Input
                  id="lignes-exclues"
                  value={saisie}
                  onChange={(e) => setSaisie(e.target.value)}
                  placeholder="Ex. 45, 102-104"
                />
                <FieldDescription>
                  {numeros.refuses.length > 0
                    ? `Ignoré : ${numeros.refuses.join(", ")} (lignes 2 à ${derniereLigne(apercu)}).`
                    : "Numéros de lignes du fichier (la ligne 1 est l’en-tête), séparés par des virgules."}
                </FieldDescription>
              </Field>
            </TabsContent>
            <TabsContent value="colonnes" className="flex flex-col gap-4 pt-4">
              {modifiee ? (
                <Alert variant="info">
                  <AlertDescription>
                    Correspondance modifiée : les anomalies affichées valent pour la correspondance
                    proposée. Chaque ligne sera contrôlée de nouveau à l’import, et le rapport
                    donnera les anomalies finales.
                  </AlertDescription>
                </Alert>
              ) : null}
              <EditeurCorrespondance
                apercu={apercu}
                correspondance={correspondance}
                onChange={setCorrespondance}
              />
            </TabsContent>
          </Tabs>
          <Actions>
            <Button variant="secondary" onClick={reprendre}>
              Retour
            </Button>
            <Button onClick={() => setEtape(3)} disabled={compte.aImporter === 0 && !modifiee}>
              Continuer avec {nombre(compte.aImporter)} {unite(type, compte.aImporter)}
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 3 && apercu && compte && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre="Vérifiez avant d’importer"
            description="Rien n’est enregistré tant que vous n’avez pas validé. L’import est journalisé avec son auteur et son fichier."
          />
          <List className="divide-y divide-border-divider">
            <ListItem label="Type de données" value={TYPES[type].libelle} />
            <ListItem label="Année académique" value={annee?.code} />
            <ListItem label="Fichier" value={apercu.nomFichier} />
            <ListItem
              label="Lignes à importer"
              value={`${nombre(compte.aImporter)}${modifiee ? " (avant le nouveau contrôle)" : ""}`}
            />
            <ListItem label="Lignes exclues" value={nombre(compte.exclues)} />
            <ListItem label="Lignes en anomalie" value={nombre(compte.enAnomalie)} />
            <ListItem
              label="Correspondance des colonnes"
              value={modifiee ? "Modifiée" : "Proposée par Délibéra"}
            />
          </List>
          {type === "NOTES" || type === "NOTES_RATTRAPAGE" ? (
            <Alert variant="info">
              <AlertTitle>Aucune note n’est écrasée</AlertTitle>
              <AlertDescription>
                Une note déjà présente et différente est remplacée : l’ancienne valeur reste
                conservée. Une délibération en séance ou clôturée refuse les notes : passez par une
                réclamation (CU14).
              </AlertDescription>
            </Alert>
          ) : null}
          <Actions>
            <Button variant="secondary" onClick={() => setEtape(2)}>
              Retour
            </Button>
            <Button onClick={importer} loading={enCours}>
              <Upload />
              Importer {nombre(compte.aImporter)} {unite(type, compte.aImporter)}
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 4 && rapport && apercu && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre="Import terminé"
            description={`${nombre(rapport.importees)} ${unite(type, rapport.importees)} importée(s) pour l’année ${annee?.code ?? ""}.`}
          />
          <List className="divide-y divide-border-divider">
            <ListItem label="Type de données" value={TYPES[type].libelle} />
            <ListItem label="Fichier" value={apercu.nomFichier} />
            <ListItem label="Lignes lues" value={nombre(rapport.lignesLues)} />
            <ListItem label="Importées" value={nombre(rapport.importees)} />
            <ListItem label="Exclues" value={nombre(rapport.exclues)} />
            <ListItem label="En anomalie" value={nombre(rapport.enAnomalie)} />
          </List>
          {rapport.anomalies.length > 0 ? (
            <TableauAnomalies anomalies={rapport.anomalies} vide="Aucune anomalie" />
          ) : null}
          <Actions>
            <Link
              href={ROUTES.historiqueImports}
              className={buttonVariants({ variant: "secondary" })}
            >
              Voir l’historique
            </Link>
            <Button onClick={recommencer}>Nouvel import</Button>
          </Actions>
        </div>
      ) : null}
    </section>
  );
}

function EtapeType({
  annees,
  typesPermis,
  type,
  onType,
  anneeId,
  onAnnee,
  onContinuer,
}: {
  annees: AnneeOuverte[];
  typesPermis: TypeDonnees[];
  type?: TypeDonnees;
  onType: (t: TypeDonnees) => void;
  anneeId?: number;
  onAnnee: (id: number) => void;
  onContinuer: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Intitule
        titre="Que voulez-vous importer ?"
        description="Choisissez le type de fichier : Délibéra vérifie ensuite les colonnes attendues et la cohérence avec le référentiel."
      />
      <div role="radiogroup" aria-label="Type de données" className="flex flex-col gap-2">
        {typesPermis.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => onType(t)}
            className={cn(
              "flex flex-col items-start gap-0.5 rounded-(--radius-row) border px-4 py-3 text-left transition-colors outline-none focus-visible:shadow-(--shadow-focus)",
              type === t
                ? "border-brand-blue bg-brand-blue-tint"
                : "border-border-subtle hover:bg-black/3 dark:hover:bg-white/5",
            )}
          >
            <span className="text-sm font-medium text-fg-primary">{TYPES[t].libelle}</span>
            <span className="text-xs text-fg-tertiary">{TYPES[t].description}</span>
          </button>
        ))}
      </div>
      {annees.length === 0 ? (
        <Alert variant="warning">
          <AlertTitle>Aucune année ouverte</AlertTitle>
          <AlertDescription>
            Un import vise une année académique ouverte.{" "}
            <Link href={ROUTES.referentiel} className="font-medium underline">
              Ouvrir une année dans le référentiel
            </Link>
          </AlertDescription>
        </Alert>
      ) : (
        <Field className="max-w-60">
          <FieldLabel>Année académique</FieldLabel>
          <Select
            value={anneeId ? String(anneeId) : undefined}
            onValueChange={(v) => onAnnee(Number(v))}
          >
            <SelectTrigger aria-label="Année académique">
              <SelectValue placeholder="Choisir l’année" />
            </SelectTrigger>
            <SelectContent>
              {annees.map((a) => (
                <SelectItem key={a.id} value={String(a.id)}>
                  {a.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
      <Actions>
        <Button onClick={onContinuer} disabled={!type || !anneeId}>
          Continuer
        </Button>
      </Actions>
    </div>
  );
}

function EditeurCorrespondance({
  apercu,
  correspondance,
  onChange,
}: {
  apercu: ApercuImport;
  correspondance: Record<string, string>;
  onChange: (c: Record<string, string>) => void;
}) {
  function choisir(colonne: string, entete: string) {
    const suivante = { ...correspondance };
    if (entete === AUCUNE) delete suivante[colonne];
    else suivante[colonne] = entete;
    onChange(suivante);
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {apercu.colonnesModele.map((c) => (
        <Field key={c.nom}>
          <FieldLabel required={c.obligatoire}>{c.nom}</FieldLabel>
          <Select value={correspondance[c.nom] ?? AUCUNE} onValueChange={(v) => choisir(c.nom, v)}>
            <SelectTrigger aria-label={`Colonne du fichier pour ${c.nom}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUCUNE}>— Aucune colonne —</SelectItem>
              {apercu.colonnesFichier.map((entete) => (
                <SelectItem key={entete} value={entete}>
                  {entete}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>{c.description}</FieldDescription>
        </Field>
      ))}
    </div>
  );
}

type AnomalieCle = AnomalieVue & { cle: string };

const COLONNES_ANOMALIES: DataGridColumn<AnomalieCle>[] = [
  { id: "ligne", header: "Ligne", accessor: (a) => a.ligne, numeric: true, sortable: true },
  { id: "colonne", header: "Colonne", accessor: (a) => a.colonne ?? "—", filterable: true },
  { id: "message", header: "Anomalie", accessor: (a) => a.message, filterable: true },
];

function TableauAnomalies({ anomalies, vide }: { anomalies: AnomalieVue[]; vide: string }) {
  return (
    <DataGrid<AnomalieCle>
      data={anomalies.map((a, i) => ({ ...a, cle: `${a.ligne}-${i}` }))}
      columns={COLONNES_ANOMALIES}
      getRowId={(a) => a.cle}
      maxHeight={420}
      emptyTitle={vide}
    />
  );
}

function colonnesLignes(entetes: string[]): DataGridColumn<LigneApercu>[] {
  return [
    { id: "numero", header: "Ligne", accessor: (l) => l.numero, numeric: true },
    ...entetes.map((entete, i) => ({
      id: `c${i}`,
      header: entete,
      accessor: (l: LigneApercu) => l.valeurs[i] ?? "",
    })),
  ];
}

function Intitule({ titre, description }: { titre: string; description: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-base font-semibold text-fg-primary">{titre}</h2>
      <p className="text-sm text-fg-tertiary">{description}</p>
    </div>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>;
}
