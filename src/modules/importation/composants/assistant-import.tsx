"use client";

import { Download, FileUp, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { traduireEntree, useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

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
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { analyser, urlModele, valider } from "../api";
import { erreurImport, type ErreurImport } from "../erreurs";
import { TYPES, unite } from "../libelles";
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
  { title: "importation.ecrans.etapes.type" },
  { title: "importation.ecrans.etapes.fichier" },
  { title: "importation.ecrans.etapes.controle" },
  { title: "importation.ecrans.etapes.validation" },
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
  const texte = useTexte();
  const { formaterDateHeure, formaterNombre } = useFormatage();
  const tx = useTranslations("importation.ecrans");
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
        message: tx("cetApercuExpire24"),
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
      toast.success(tx("importTermine"), {
        description: tx("importeesExclues", {
          n: resultat.importees,
          notes: unite(type),
          exclues: resultat.exclues,
        }),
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
      aria-label={tx("assistantImport")}
      className="flex flex-col gap-6 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)"
    >
      <Stepper steps={ETAPES.map((e) => traduireEntree(texte, e))} current={etape} />
      <hr className="border-border-divider" />

      {erreur ? (
        <Alert variant="danger">
          <AlertTitle>
            {erreur.reprendre ? tx("apercuIndisponible") : tx("importImpossible")}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>{texte(erreur.message)}</span>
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
                  {tx("televerserNouveauFichier")}
                </Button>
              ) : null}
              {erreur.referentiel ? (
                <Link href={ROUTES.referentiel} className="font-medium underline">
                  {tx("ouvrirReferentielAcademique")}
                </Link>
              ) : null}
              {erreur.modele && type ? (
                <a href={urlModele(type)} className="font-medium underline">
                  {tx("telechargerModele")}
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
            titre={tx("deposezFichier", { type: texte(TYPES[type].libelle).toLowerCase() })}
            description={tx("anneeFichier", { annee: annee?.code ?? "" })}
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
              {tx("modeleXlsx")}
            </a>
            <a
              href={urlModele(type, "CSV")}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {tx("modeleCsv")}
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
              {tx("retour")}
            </Button>
            <Button onClick={analyserFichier} disabled={!fichier} loading={enCours}>
              <FileUp />
              {tx("analyserFichier")}
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 2 && apercu && compte && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre={tx("controle", { nomFichier: apercu.nomFichier })}
            description={tx("lignesLuesDetail", {
              n: apercu.nbLignes,
              date: formaterDateHeure(`${apercu.expireLe}Z`, fuseau),
            })}
          />
          {apercu.dejaImporte ? (
            <Alert variant="warning">
              <AlertTitle>{tx("fichierDejaEteImporte")}</AlertTitle>
              <AlertDescription>{tx("fichierIdentiqueFigureDans")}</AlertDescription>
            </Alert>
          ) : null}
          {apercu.colonnesManquantes.length > 0 ? (
            <Alert variant="danger">
              <AlertTitle>{tx("colonnesObligatoiresSansCorrespondance")}</AlertTitle>
              <AlertDescription>
                {tx("colonnesManquantes", { colonnes: apercu.colonnesManquantes.join(", ") })}
              </AlertDescription>
            </Alert>
          ) : null}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard value={formaterNombre(compte.lues)} label={tx("lignesLues")} />
            <StatCard
              value={formaterNombre(compte.enAnomalie)}
              label={tx("anomalie")}
              tone="danger"
              hint={tx("jamaisImportees")}
            />
            <StatCard
              value={formaterNombre(compte.exclues)}
              label={tx("exclues")}
              tone="warning"
              hint={tx("parVous")}
            />
            <StatCard
              value={formaterNombre(compte.aImporter)}
              label={tx("importer")}
              tone="success"
            />
          </div>
          <Tabs defaultValue="anomalies">
            <TabsList variant="underline">
              <TabsTrigger value="anomalies">
                {tx("anomaliesN", { n: apercu.anomalies.length })}
              </TabsTrigger>
              <TabsTrigger value="lignes">{tx("premieresLignes")}</TabsTrigger>
              <TabsTrigger value="colonnes">{tx("correspondanceColonnes")}</TabsTrigger>
            </TabsList>
            <TabsContent value="anomalies" className="pt-4">
              <TableauAnomalies
                anomalies={apercu.anomalies}
                vide={tx("aucuneAnomalieCorrespondance")}
              />
            </TabsContent>
            <TabsContent value="lignes" className="flex flex-col gap-4 pt-4">
              <p className="text-sm text-fg-tertiary">{tx("cochezLignesImporterSeules")}</p>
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
                <FieldLabel htmlFor="lignes-exclues">{tx("autresLignesExclure")}</FieldLabel>
                <Input
                  id="lignes-exclues"
                  value={saisie}
                  onChange={(e) => setSaisie(e.target.value)}
                  placeholder={tx("ex45102104")}
                />
                <FieldDescription>
                  {numeros.refuses.length > 0
                    ? tx("ignore", {
                        numeros: numeros.refuses.join(", "),
                        derniere: derniereLigne(apercu),
                      })
                    : tx("numerosLignesFichierLigne")}
                </FieldDescription>
              </Field>
            </TabsContent>
            <TabsContent value="colonnes" className="flex flex-col gap-4 pt-4">
              {modifiee ? (
                <Alert variant="info">
                  <AlertDescription>
                    {tx("correspondanceModifieeAnomaliesAffichees")}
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
              {tx("retour")}
            </Button>
            <Button onClick={() => setEtape(3)} disabled={compte.aImporter === 0 && !modifiee}>
              {tx("continuerAvec", { n: compte.aImporter, notes: unite(type) })}
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 3 && apercu && compte && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre={tx("verifiezAvantImporter")}
            description={tx("rienEnregistreTantVous")}
          />
          <List className="divide-y divide-border-divider">
            <ListItem label={tx("typeDonnees")} value={texte(TYPES[type].libelle)} />
            <ListItem label={tx("anneeAcademique")} value={annee?.code} />
            <ListItem label={tx("fichier")} value={apercu.nomFichier} />
            <ListItem
              label={tx("lignesImporter")}
              value={`${formaterNombre(compte.aImporter)}${modifiee ? tx("avantNouveauControle") : ""}`}
            />
            <ListItem label={tx("lignesExclues")} value={formaterNombre(compte.exclues)} />
            <ListItem label={tx("lignesAnomalie")} value={formaterNombre(compte.enAnomalie)} />
            <ListItem
              label={tx("correspondanceColonnes")}
              value={modifiee ? tx("modifiee") : tx("proposeeDelibera")}
            />
          </List>
          {type === "NOTES" || type === "NOTES_RATTRAPAGE" ? (
            <Alert variant="info">
              <AlertTitle>{tx("aucuneNoteEcrasee")}</AlertTitle>
              <AlertDescription>{tx("noteDejaPresenteDifferente")}</AlertDescription>
            </Alert>
          ) : null}
          <Actions>
            <Button variant="secondary" onClick={() => setEtape(2)}>
              {tx("retour")}
            </Button>
            <Button onClick={importer} loading={enCours}>
              <Upload />
              {tx("importerN", { n: compte.aImporter, notes: unite(type) })}
            </Button>
          </Actions>
        </div>
      ) : null}

      {etape === 4 && rapport && apercu && type ? (
        <div className="flex flex-col gap-5">
          <Intitule
            titre={tx("importTermine")}
            description={tx("importeesPourAnnee", {
              n: rapport.importees,
              notes: unite(type),
              annee: annee?.code ?? "",
            })}
          />
          <List className="divide-y divide-border-divider">
            <ListItem label={tx("typeDonnees")} value={texte(TYPES[type].libelle)} />
            <ListItem label={tx("fichier")} value={apercu.nomFichier} />
            <ListItem label={tx("lignesLues")} value={formaterNombre(rapport.lignesLues)} />
            <ListItem label={tx("importees")} value={formaterNombre(rapport.importees)} />
            <ListItem label={tx("exclues")} value={formaterNombre(rapport.exclues)} />
            <ListItem label={tx("anomalie")} value={formaterNombre(rapport.enAnomalie)} />
          </List>
          {rapport.anomalies.length > 0 ? (
            <TableauAnomalies anomalies={rapport.anomalies} vide={tx("aucuneAnomalie")} />
          ) : null}
          <Actions>
            <Link
              href={ROUTES.historiqueImports}
              className={buttonVariants({ variant: "secondary" })}
            >
              {tx("voirHistorique")}
            </Link>
            <Button onClick={recommencer}>{tx("nouvelImport")}</Button>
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
  const texte = useTexte();
  const tx = useTranslations("importation.ecrans");
  return (
    <div className="flex flex-col gap-5">
      <Intitule
        titre={tx("voulezVousImporter")}
        description={tx("choisissezTypeFichierDelibera")}
      />
      <div role="radiogroup" aria-label={tx("typeDonnees")} className="flex flex-col gap-2">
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
            <span className="text-sm font-medium text-fg-primary">{texte(TYPES[t].libelle)}</span>
            <span className="text-xs text-fg-tertiary">{texte(TYPES[t].description)}</span>
          </button>
        ))}
      </div>
      {annees.length === 0 ? (
        <Alert variant="warning">
          <AlertTitle>{tx("aucuneAnneeOuverte")}</AlertTitle>
          <AlertDescription>
            {tx("importViseAnnee")}{" "}
            <Link href={ROUTES.referentiel} className="font-medium underline">
              {tx("ouvrirAnneeDansReferentiel")}
            </Link>
          </AlertDescription>
        </Alert>
      ) : (
        <Field className="max-w-60">
          <FieldLabel>{tx("anneeAcademique")}</FieldLabel>
          <Select
            value={anneeId ? String(anneeId) : undefined}
            onValueChange={(v) => onAnnee(Number(v))}
          >
            <SelectTrigger aria-label={tx("anneeAcademique")}>
              <SelectValue placeholder={tx("choisirAnnee")} />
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
          {tx("continuer")}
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
  const tx = useTranslations("importation.ecrans");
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
            <SelectTrigger aria-label={tx("colonneFichier", { nom: c.nom })}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUCUNE}>{tx("aucuneColonne")}</SelectItem>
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
