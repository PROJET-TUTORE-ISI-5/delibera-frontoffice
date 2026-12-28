"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch, type FieldPath, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";
import { useTexte, useTraducteurLibre } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PageActions, PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui/settings-panel";
import { Switch } from "@/components/ui/switch";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { routeJeuParametres, ROUTES } from "@/lib/routes";
import { optionsNiveaux } from "@/modules/referentiel/libelles";
import type { AnneeVue, Cycle, Niveau } from "@/modules/referentiel/types";

import { enregistrerJeuParametres } from "../actions";
import {
  COMBINAISON_CC,
  differences,
  MODE_MOYENNE,
  MODE_RATTRAPAGE,
  niveauxAppliques,
  PORTEE_PARAMETRES,
  porteeJeu,
  prochaineVersion,
  STATUT_JEU,
  TRAITEMENT_ABSENCE,
  versionsDuJeu,
} from "../libelles";
import { schemaParametres, type ValeursParametres } from "../schemas";
import {
  COMBINAISONS_CC,
  MODES_MOYENNE,
  MODES_RATTRAPAGE,
  PORTEES_PARAMETRES,
  TRAITEMENTS_ABSENCE,
  type CibleEnregistrement,
  type JeuParametresVue,
  type PorteeParametres,
  type StatutVersion,
} from "../types";

type Sortie = z.output<typeof schemaParametres>;
type Formulaire = UseFormReturn<ValeursParametres, unknown, Sortie>;

function saisie(n: number): string {
  return String(n).replace(".", ",");
}

function valeursInitiales(jeu: JeuParametresVue | undefined, anneeId?: number): ValeursParametres {
  if (!jeu) {
    // Aucun nombre ni aucun mode proposé d'office (BNF02, SPEC.md § 6).
    return {
      anneeId: anneeId === undefined ? "" : String(anneeId),
      portee: "",
      cycleId: "",
      niveauId: "",
      creditsAnnee: "",
      noteValidation: "",
      noteEliminatoire: "",
      capitalisationEC: false,
      modeRattrapage: "",
      modeMoyenne: "",
      combinaisonCC: "",
      traitementAbsence: "",
      delaiReclamationJours: "",
      historiqueAnnees: "",
      presumerCreditsAnterieurs: false,
      presumerTroncCommun: false,
    };
  }
  return {
    anneeId: String(jeu.annee.id),
    portee: jeu.portee,
    cycleId: jeu.cycle ? String(jeu.cycle.id) : "",
    niveauId: jeu.niveau ? String(jeu.niveau.id) : "",
    creditsAnnee: String(jeu.creditsAnnee),
    noteValidation: saisie(jeu.noteValidation),
    noteEliminatoire: saisie(jeu.noteEliminatoire),
    capitalisationEC: jeu.capitalisationEC,
    modeRattrapage: jeu.modeRattrapage,
    modeMoyenne: jeu.modeMoyenne,
    combinaisonCC: jeu.combinaisonCC,
    traitementAbsence: jeu.traitementAbsence,
    delaiReclamationJours: String(jeu.delaiReclamationJours),
    historiqueAnnees: String(jeu.historiqueAnnees),
    presumerCreditsAnterieurs: jeu.presumerCreditsAnterieurs,
    presumerTroncCommun: jeu.presumerTroncCommun,
  };
}

function cibleInitiale(jeu: JeuParametresVue | undefined): CibleEnregistrement {
  if (!jeu) return { type: "creation" };
  return jeu.modifiable
    ? { type: "modification", id: jeu.id }
    : { type: "nouvelle-version", id: jeu.id };
}

const TON_VERSION: Record<StatutVersion, "brand" | "success" | "neutral"> = {
  BROUILLON: "brand",
  ACTIVE: "success",
  ARCHIVEE: "neutral",
};

/** Nombre saisi dans une ligne de réglage, avec son unité. */
function ChampNombre({
  formulaire,
  nom,
  libelle,
  unite,
  lectureSeule,
}: {
  formulaire: Formulaire;
  nom:
    | "creditsAnnee"
    | "noteValidation"
    | "noteEliminatoire"
    | "delaiReclamationJours"
    | "historiqueAnnees";
  libelle: string;
  unite: string;
  lectureSeule: boolean;
}) {
  return (
    <FormField
      control={formulaire.control}
      name={nom}
      render={({ field }) => (
        <FormItem className="items-end">
          <FormControl>
            <Input
              {...field}
              inputMode="decimal"
              autoComplete="off"
              disabled={lectureSeule}
              aria-label={libelle}
              rightItem={unite}
              className="w-32"
            />
          </FormControl>
          <FormMessage className="max-w-64 text-right" />
        </FormItem>
      )}
    />
  );
}

/** Choix dans une énumération, dans une ligne de réglage. */
function ChampChoix<T extends string>({
  formulaire,
  nom,
  libelle,
  valeurs,
  libelles,
  lectureSeule,
}: {
  formulaire: Formulaire;
  nom: "modeRattrapage" | "modeMoyenne" | "combinaisonCC" | "traitementAbsence";
  libelle: string;
  valeurs: readonly T[];
  libelles: Record<T, string>;
  lectureSeule: boolean;
}) {
  const t = useTranslations("regles.ecrans");
  return (
    <FormField
      control={formulaire.control}
      name={nom}
      render={({ field }) => (
        <FormItem className="items-end">
          <Select value={field.value} onValueChange={field.onChange} disabled={lectureSeule}>
            <FormControl>
              <SelectTrigger className="w-60" aria-label={libelle}>
                <SelectValue placeholder={t("choisir")} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {valeurs.map((v) => (
                <SelectItem key={v} value={v}>
                  {libelles[v]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage className="max-w-64 text-right" />
        </FormItem>
      )}
    />
  );
}

/**
 * CU13 – Jeu de paramètres de délibération (maquettes « Paramètres – jeu Cycle Ingénieur »,
 * « erreur de cohérence », « enregistrer une nouvelle version ») : portée (année, école, cycle ou
 * niveau), crédits et notes, règles de calcul, réclamations et historique. Un jeu figé par une
 * délibération ne se modifie plus : l'enregistrer crée une nouvelle version, annoncée.
 */
export function EditeurParametres({
  jeu,
  jeux,
  annees,
  anneeParDefaut,
  cycles,
  niveaux,
}: {
  /** Version ouverte ; absente pour un nouveau jeu. */
  jeu?: JeuParametresVue;
  /** Tous les jeux de l'école (versions, jeu actif de la portée). */
  jeux: readonly JeuParametresVue[];
  annees: readonly AnneeVue[];
  /** Année proposée pour un nouveau jeu (l'année ouverte). */
  anneeParDefaut?: number;
  cycles: readonly Cycle[];
  niveaux: readonly Niveau[];
}) {
  const texte = useTexte();
  const tl = useTraducteurLibre();
  const { formaterDate } = useFormatage();
  const t = useTranslations("regles.ecrans");
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [cible, setCible] = useState<CibleEnregistrement>(() => cibleInitiale(jeu));
  const [activationRefusee, setActivationRefusee] = useState(false);
  const [aConfirmer, setAConfirmer] = useState<Sortie | null>(null);
  const formulaire = useForm<ValeursParametres, unknown, Sortie>({
    resolver: useResolveurZod(schemaParametres),
    defaultValues: valeursInitiales(jeu, anneeParDefaut),
  });
  const [anneeId, portee, cycleId, niveauId] = useWatch({
    control: formulaire.control,
    name: ["anneeId", "portee", "cycleId", "niveauId"],
  });

  const lectureSeule = jeu?.statut === "ARCHIVEE";
  const porteeFigee = jeu !== undefined;
  const versions = useMemo(() => (jeu ? versionsDuJeu(jeux, jeu) : []), [jeux, jeu]);
  const numeroVersion =
    cible.type === "creation"
      ? 1
      : cible.type === "modification"
        ? (jeux.find((j) => j.id === cible.id)?.version ?? jeu?.version ?? 1)
        : prochaineVersion(versions);
  const statutAffiche: StatutVersion =
    jeu && numeroVersion === jeu.version ? jeu.statut : "BROUILLON";
  /** Le jeu ouvert est actif et se modifie sur place : il reste actif. */
  const surPlace = cible.type === "modification" && statutAffiche === "ACTIVE";

  /** Jeu actif de la portée saisie : l'activation le remplacera. */
  const remplace = jeux.find(
    (j) =>
      j.statut === "ACTIVE" &&
      String(j.annee.id) === anneeId &&
      j.portee === portee &&
      (portee !== "CYCLE" || String(j.cycle?.id) === cycleId) &&
      (portee !== "NIVEAU" || String(j.niveau?.id) === niveauId),
  );

  const optionsNiveau = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const anneesTriees = useMemo(
    () => [...annees].sort((a, b) => b.dateDebut.localeCompare(a.dateDebut)),
    [annees],
  );

  function placerErreurs(erreurs: Record<string, string> | undefined, message: string) {
    for (const [champ, texte] of Object.entries(erreurs ?? {})) {
      formulaire.setError(champ as FieldPath<ValeursParametres>, { message: texte });
    }
    formulaire.setError("root", { message });
  }

  function envoyer(valeurs: Sortie, activer: boolean) {
    setAConfirmer(null);
    demarrer(async () => {
      const resultat = await enregistrerJeuParametres(cible, valeurs, activer);
      if (!resultat.ok) {
        setActivationRefusee(resultat.id !== undefined);
        if (resultat.id !== undefined) setCible({ type: "modification", id: resultat.id });
        placerErreurs(resultat.erreurs, resultat.message);
        return;
      }
      if (activer || surPlace) {
        toast.success(
          activer ? t("versionActivee", { numeroVersion }) : t("jeuParametresEnregistre"),
          {
            description: t("modificationInscriteJournalAudit"),
          },
        );
        router.push(ROUTES.parametres);
        return;
      }
      toast.success(t("brouillonEnregistre"));
      if (cible.type === "modification" && cible.id === resultat.id) {
        formulaire.reset(valeurs);
        router.refresh();
      } else {
        router.replace(routeJeuParametres(resultat.id));
      }
    });
  }

  function demanderActivation(valeurs: Sortie) {
    if (remplace) setAConfirmer(valeurs);
    else envoyer(valeurs, true);
  }

  function choisirPortee(valeur: string) {
    formulaire.setValue("portee", valeur as PorteeParametres, {
      shouldValidate: true,
      shouldDirty: true,
    });
    formulaire.setValue("cycleId", "");
    formulaire.setValue("niveauId", "");
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;
  const nomPortee = jeu ? porteeJeu(tl, jeu) : t("nouveauJeu");
  const titre = jeu ? t("parametres", { nomPortee }) : t("nouveauJeuParametres");
  const description = jeu
    ? t("descriptionJeu", {
        annee: jeu.annee.code,
        version: jeu.version,
        statut: texte(STATUT_JEU[jeu.statut].libelle).toLowerCase(),
        depuis: jeu.dateActivation ? formaterDate(jeu.dateActivation) : "aucun",
        appliques: jeu.niveauxAppliques.length > 0 ? niveauxAppliques(jeu) : "aucun",
      })
    : t("jeuPlusPrecisApplique2");
  const libelleActivation =
    jeu?.statut === "ACTIVE" && !jeu.modifiable
      ? t("enregistrerVersion", { numeroVersion })
      : numeroVersion === 1
        ? t("activerJeu")
        : t("activerVersion", { numeroVersion });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.parametres}>{t("reglesParametres")}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{nomPortee}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={titre}
        description={description}
      />

      {erreurGenerale ? (
        <Alert variant="danger" role="alert">
          <AlertTitle>
            {activationRefusee ? t("jeuPeutEtreActive") : t("jeuParametresEteEnregistre")}
          </AlertTitle>
          <AlertDescription>{erreurGenerale}</AlertDescription>
        </Alert>
      ) : jeu?.statut === "ARCHIVEE" ? (
        <Alert variant="info">
          <AlertTitle>{t("versionRemplacee")}</AlertTitle>
          <AlertDescription>{t("elleResteRattacheeDeliberations")}</AlertDescription>
        </Alert>
      ) : jeu?.statut === "ACTIVE" && !jeu.modifiable ? (
        <Alert variant="info">
          <AlertTitle>
            {t("versionFigee", { version: jeu.version, n: jeu.deliberations })}
          </AlertTitle>
          <AlertDescription>
            {t("versionFigeeDetail", { numero: numeroVersion, version: jeu.version })}
          </AlertDescription>
        </Alert>
      ) : null}

      <Form {...formulaire}>
        <form
          onSubmit={formulaire.handleSubmit((v) => envoyer(v, false))}
          className="flex flex-col gap-6"
          noValidate
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:items-start">
            <Card>
              <CardHeader>
                <CardTitle>{t("portee")}</CardTitle>
                <CardDescription>{t("unSeulJeuActif")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={formulaire.control}
                  name="anneeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("anneeAcademique")}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={lectureSeule || porteeFigee}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("choisirAnnee")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {anneesTriees.map((a) => (
                            <SelectItem key={a.id} value={String(a.id)}>
                              {a.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="portee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("typePortee")}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={choisirPortee}
                        disabled={lectureSeule || porteeFigee}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("choisirPortee")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {PORTEES_PARAMETRES.map((p) => (
                            <SelectItem key={p} value={p}>
                              {texte(PORTEE_PARAMETRES[p])}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>{t("ecoleEntiereCycleOu")}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {portee === "CYCLE" ? (
                  <FormField
                    control={formulaire.control}
                    name="cycleId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("cycle")}</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={lectureSeule || porteeFigee}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t("choisirCycle")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {cycles.map((c) => (
                              <SelectItem key={c.id} value={String(c.id)}>
                                {c.libelle}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {jeu ? (
                          <FormDescription>
                            {t("applique2", { niveauxAppliques: niveauxAppliques(jeu) })}
                          </FormDescription>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : portee === "NIVEAU" ? (
                  <FormField
                    control={formulaire.control}
                    name="niveauId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("niveau")}</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={lectureSeule || porteeFigee}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t("choisirNiveau")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {optionsNiveau.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>{t("versionsJeu")}</CardTitle>
                <Badge variant={STATUT_JEU[statutAffiche].variante}>
                  {t("versionStatut", {
                    version: numeroVersion,
                    statut: texte(STATUT_JEU[statutAffiche].libelle).toLowerCase(),
                  })}
                </Badge>
              </CardHeader>
              <CardContent>
                {versions.length === 0 ? (
                  <p className="text-sm text-fg-tertiary">{t("version1SeraCreee")}</p>
                ) : (
                  <Timeline>
                    {versions.map((v, i) => {
                      const precedente = versions[i + 1];
                      const changements = precedente ? differences(tl, precedente, v) : [];
                      const titreVersion = t("versionStatut", {
                        version: v.version,
                        statut: texte(STATUT_JEU[v.statut].libelle).toLowerCase(),
                      });
                      return (
                        <TimelineItem
                          key={v.id}
                          tone={TON_VERSION[v.statut]}
                          title={
                            v.id === jeu?.id ? (
                              <span>
                                {titreVersion}{" "}
                                <span className="font-normal text-fg-tertiary">{t("ouverte")}</span>
                              </span>
                            ) : (
                              <Link href={routeJeuParametres(v.id)} className="hover:underline">
                                {titreVersion}
                              </Link>
                            )
                          }
                          time={v.dateActivation ? formaterDate(v.dateActivation) : "en cours"}
                        >
                          {precedente
                            ? changements.length > 0
                              ? changements.join(" · ")
                              : t("aucunReglageChange")
                            : t("creationJeu")}
                        </TimelineItem>
                      );
                    })}
                  </Timeline>
                )}
              </CardContent>
            </Card>
          </div>

          <SettingsPanel>
            <SettingsSection title={t("creditsNotes")} description={t("t20AppliqueesChaqueEc")}>
              <Reglage libelle={t("creditsAnnee")} description={t("totalCreditsNiveau")}>
                <ChampNombre
                  formulaire={formulaire}
                  nom="creditsAnnee"
                  libelle={t("creditsAnnee")}
                  unite={t("unite.credits")}
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage libelle={t("noteValidation")} description={t("ecValidePartirNote")}>
                <ChampNombre
                  formulaire={formulaire}
                  nom="noteValidation"
                  libelle={t("noteValidation")}
                  unite="/ 20"
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage
                libelle={t("noteEliminatoire")}
                description={t("inferieureNoteValidationDessous")}
              >
                <ChampNombre
                  formulaire={formulaire}
                  nom="noteEliminatoire"
                  libelle={t("noteEliminatoire")}
                  unite="/ 20"
                  lectureSeule={lectureSeule}
                />
              </Reglage>
            </SettingsSection>

            <SettingsSection title={t("calcul")} description={t("commentPlateformeRetientNotes")}>
              <Reglage libelle={t("capitalisationEc")} description={t("ecValidesUeNon")}>
                <FormField
                  control={formulaire.control}
                  name="capitalisationEC"
                  render={({ field }) => (
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={lectureSeule}
                        aria-label={t("capitalisationEc")}
                      />
                    </FormControl>
                  )}
                />
              </Reglage>
              <Reglage libelle={t("modeRattrapage")} description={t("noteRetenueEcPasse")}>
                <ChampChoix
                  formulaire={formulaire}
                  nom="modeRattrapage"
                  libelle={t("modeRattrapage")}
                  valeurs={MODES_RATTRAPAGE}
                  libelles={MODE_RATTRAPAGE}
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage libelle={t("modeMoyenne")} description={t("calculNoteUePartir")}>
                <ChampChoix
                  formulaire={formulaire}
                  nom="modeMoyenne"
                  libelle={t("modeMoyenne")}
                  valeurs={MODES_MOYENNE}
                  libelles={MODE_MOYENNE}
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage
                libelle={t("combinaisonControlesContinus")}
                description={t("quandEcComptePlusieurs")}
              >
                <ChampChoix
                  formulaire={formulaire}
                  nom="combinaisonCC"
                  libelle={t("combinaisonControlesContinus")}
                  valeurs={COMBINAISONS_CC}
                  libelles={COMBINAISON_CC}
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage
                libelle={t("traitementAbsences")}
                description={t("absenceEvaluationSansJustificatif")}
              >
                <ChampChoix
                  formulaire={formulaire}
                  nom="traitementAbsence"
                  libelle={t("traitementAbsences")}
                  valeurs={TRAITEMENTS_ABSENCE}
                  libelles={TRAITEMENT_ABSENCE}
                  lectureSeule={lectureSeule}
                />
              </Reglage>
            </SettingsSection>

            <SettingsSection
              title={t("reclamationsHistorique")}
              description={t("suitPublicationResultats")}
            >
              <Reglage
                libelle={t("delaiReclamation")}
                description={t("compteJoursPartirPublication")}
              >
                <ChampNombre
                  formulaire={formulaire}
                  nom="delaiReclamationJours"
                  libelle={t("delaiReclamation")}
                  unite="jours"
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage
                libelle={t("profondeurHistorique")}
                description={t("anneesAcquisImporteesCalculer")}
              >
                <ChampNombre
                  formulaire={formulaire}
                  nom="historiqueAnnees"
                  libelle={t("profondeurHistorique")}
                  unite="ans"
                  lectureSeule={lectureSeule}
                />
              </Reglage>
              <Reglage
                libelle={t("creditsReputesAcquis")}
                description={t("sansHistoriqueImporteNiveaux")}
              >
                <FormField
                  control={formulaire.control}
                  name="presumerCreditsAnterieurs"
                  render={({ field }) => (
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={lectureSeule}
                        aria-label={t("creditsReputesAcquis")}
                      />
                    </FormControl>
                  )}
                />
              </Reglage>
              <Reglage
                libelle={t("troncCommunReputeAcquis")}
                description={t("premierNiveauSaFiliere")}
              >
                <FormField
                  control={formulaire.control}
                  name="presumerTroncCommun"
                  render={({ field }) => (
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={lectureSeule}
                        aria-label={t("troncCommunReputeAcquis")}
                      />
                    </FormControl>
                  )}
                />
              </Reglage>
            </SettingsSection>
          </SettingsPanel>

          <PageActions start={lectureSeule ? undefined : t("champsMarquesAsterisqueObligatoires")}>
            {lectureSeule ? (
              <Link href={ROUTES.parametres} className={buttonVariants({ variant: "secondary" })}>
                {t("retourParametres")}
              </Link>
            ) : (
              <>
                <Link href={ROUTES.parametres} className={buttonVariants({ variant: "ghost" })}>
                  {t("annuler")}
                </Link>
                {surPlace ? (
                  <Button type="submit" variant="primary" loading={enCours} disabled={enCours}>
                    <Check />
                    {t("enregistrer")}
                  </Button>
                ) : (
                  <>
                    <Button type="submit" variant="secondary" loading={enCours} disabled={enCours}>
                      {t("enregistrerBrouillon")}
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      loading={enCours}
                      disabled={enCours}
                      onClick={formulaire.handleSubmit(demanderActivation)}
                    >
                      <Check />
                      {libelleActivation}
                    </Button>
                  </>
                )}
              </>
            )}
          </PageActions>
        </form>
      </Form>

      <AlertDialog open={aConfirmer !== null} onOpenChange={(o) => !o && setAConfirmer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmationQ", { action: libelleActivation })}</AlertDialogTitle>
            <AlertDialogDescription>
              {remplace
                ? `${t("remplaceraJeu", {
                    version: remplace.version,
                    portee: porteeJeu(tl, remplace),
                    annee: remplace.annee.code,
                  })} ${
                    remplace.deliberations > 0
                      ? t("deliberationsGardent", {
                          n: remplace.deliberations,
                          version: remplace.version,
                        })
                      : ""
                  }`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("annuler")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => aConfirmer && envoyer(aConfirmer, true)}>
              {libelleActivation}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Reglage({
  libelle,
  description,
  children,
}: {
  libelle: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <SettingsRow label={libelle} description={description}>
      {children}
    </SettingsRow>
  );
}
