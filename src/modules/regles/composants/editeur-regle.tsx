"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { Check, CircleAlert, CircleCheck, CircleX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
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
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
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
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { routeRegle, ROUTES } from "@/lib/routes";
import {
  filieresCouvrant,
  optionsNiveaux,
  parCode,
  specialitesDes,
} from "@/modules/referentiel/libelles";
import type {
  ElementCatalogueVue,
  FiliereVue,
  Niveau,
  SpecialiteVue,
} from "@/modules/referentiel/types";
import { depuisIso, versIso } from "@/modules/securite/utilisateurs/dates";

import { enregistrerRegle } from "../actions";
import {
  formaterNombre,
  lectureEnClair,
  porteeRegle,
  prochaineVersion,
  regleActiveDeLaPortee,
  STATUT_REGLE,
  texteFiliere,
  versionsDe,
} from "../libelles";
import {
  nouvelleCondition,
  schemaCondition,
  schemaRegle,
  seuilLimiteValide,
  nombre,
  type ValeursRegle,
} from "../schemas";
import type { CibleEnregistrement, ReglePassageVue, StatutVersion } from "../types";
import { ConditionsRegle } from "./conditions-regle";

type Sortie = z.output<typeof schemaRegle>;

/** 12.5 → « 12,5 » : la saisie suit l'écriture française. */
function saisie(n: number): string {
  return String(n).replace(".", ",");
}

function valeursInitiales(regle: ReglePassageVue | undefined): ValeursRegle {
  if (!regle) {
    return {
      code: "",
      libelle: "",
      niveauId: "",
      filiereId: "",
      specialiteId: "",
      dateEffet: "",
      combinaison: "ET",
      conditions: [nouvelleCondition()],
    };
  }
  return {
    code: regle.code,
    libelle: regle.libelle,
    niveauId: String(regle.niveau.id),
    filiereId: regle.filiere ? String(regle.filiere.id) : "",
    specialiteId: regle.specialite ? String(regle.specialite.id) : "",
    dateEffet: regle.dateEffet,
    combinaison: regle.combinaison,
    conditions: [...regle.conditions]
      .sort((a, b) => a.ordre - b.ordre)
      .map((c) => ({
        variable: c.variable,
        operateur: c.operateur,
        valeur: saisie(c.valeur),
        derogeable: c.derogeable,
        seuilLimite: c.seuilLimite === null ? "" : saisie(c.seuilLimite),
        niveauId: c.niveau ? String(c.niveau.id) : "",
        ueId: c.ue ? String(c.ue.id) : "",
      })),
  };
}

/** Ce que fait l'enregistrement, d'après la version ouverte. */
function cibleInitiale(regle: ReglePassageVue | undefined): CibleEnregistrement {
  if (!regle) return { type: "creation" };
  return regle.modifiable
    ? { type: "modification", id: regle.id }
    : { type: "nouvelle-version", id: regle.id };
}

/** Choix « Filière ou spécialité » : « f:42 », « s:51 », ou vide (toutes filières). */
function choixFiliere(filiereId: string, specialiteId: string): string {
  if (specialiteId) return `s:${specialiteId}`;
  return filiereId ? `f:${filiereId}` : "";
}

type Controle = { etat: "ok" | "erreur" | "attention"; texte: string };

const ICONE_CONTROLE = {
  ok: <CircleCheck className="size-4 shrink-0 text-status-success" aria-hidden />,
  erreur: <CircleX className="size-4 shrink-0 text-status-danger" aria-hidden />,
  attention: <CircleAlert className="size-4 shrink-0 text-status-warning" aria-hidden />,
};

const TON_VERSION: Record<StatutVersion, "brand" | "success" | "neutral"> = {
  BROUILLON: "brand",
  ACTIVE: "success",
  ARCHIVEE: "neutral",
};

/**
 * CU02 – Éditeur de règle de passage (maquette 4) : portée, conditions, combinaison ET ou OU,
 * lecture en clair mise à jour en direct et contrôles de cohérence (confort : l'API refait tout).
 * Une règle active ne se modifie pas : l'enregistrer crée une nouvelle version, annoncée avant
 * l'enregistrement. Une version archivée se lit seulement.
 */
export function EditeurRegle({
  regle,
  regles,
  niveaux,
  filieres,
  specialites,
  ues,
  peutGerer,
}: {
  /** Version ouverte ; absente pour une nouvelle règle. */
  regle?: ReglePassageVue;
  /** Toutes les versions de toutes les règles (historique, règle active de la portée). */
  regles: readonly ReglePassageVue[];
  niveaux: readonly Niveau[];
  filieres: readonly FiliereVue[];
  specialites: readonly SpecialiteVue[];
  ues: readonly ElementCatalogueVue[];
  peutGerer: boolean;
}) {
  const texte = useTexte();
  const traduire = useTexte();
  const tl = useTraducteurLibre();
  const { formaterDate } = useFormatage();
  const t = useTranslations("regles.ecrans");
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  /** Brouillon enregistré mais activation refusée : titre de l'alerte d'erreur. */
  const [activationRefusee, setActivationRefusee] = useState(false);
  const [cible, setCible] = useState<CibleEnregistrement>(() => cibleInitiale(regle));
  const [aConfirmer, setAConfirmer] = useState<Sortie | null>(null);
  const formulaire = useForm<ValeursRegle, unknown, Sortie>({
    resolver: useResolveurZod(schemaRegle),
    defaultValues: valeursInitiales(regle),
  });

  const lectureSeule = !peutGerer || regle?.statut === "ARCHIVEE";
  /** Code et portée ne changent plus d'une version à l'autre (ni après la création). */
  const codeFige = regle !== undefined;
  const porteeFigee = regle !== undefined && (regle.version > 1 || !regle.modifiable);

  const [code, niveauId, filiereId, specialiteId, combinaison, conditions] = useWatch({
    control: formulaire.control,
    name: ["code", "niveauId", "filiereId", "specialiteId", "combinaison", "conditions"],
  });

  const versions = useMemo(() => (regle ? versionsDe(regles, regle.code) : []), [regles, regle]);
  /** Numéro de la version que l'enregistrement produira (affichage : l'API le fixe). */
  const numeroVersion =
    cible.type === "creation"
      ? 1
      : cible.type === "modification"
        ? (regles.find((r) => r.id === cible.id)?.version ?? regle?.version ?? 1)
        : prochaineVersion(versions);

  const niveau = niveaux.find((n) => String(n.id) === niveauId);
  const arrivee = niveau
    ? niveau.niveauSuivantId === null
      ? null
      : (niveaux.find((n) => n.id === niveau.niveauSuivantId)?.libelle ?? null)
    : undefined;
  const filiere = filieres.find((f) => String(f.id) === filiereId);
  const specialite = specialites.find((s) => String(s.id) === specialiteId);

  const optionsNiveau = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const optionsUe = useMemo<ComboboxOption[]>(
    () => parCode(ues).map((u) => ({ value: String(u.id), label: `${u.code} · ${u.libelle}` })),
    [ues],
  );
  const optionsFiliere = useMemo<ComboboxOption[]>(() => {
    if (!niveauId) return [];
    const couvrant = filieresCouvrant(filieres, Number(niveauId));
    return [
      { value: "", label: t("toutesFilieres") },
      ...couvrant.map((f) => ({ value: `f:${f.id}`, label: `${f.code} · ${f.libelle}` })),
      ...specialitesDes(
        specialites,
        couvrant.map((f) => f.id),
      ).map((s) => ({ value: `s:${s.id}`, label: `${s.filiere.code} · ${s.libelle}` })),
    ];
  }, [t, filieres, specialites, niveauId]);

  const portee = niveauId
    ? {
        niveauId: Number(niveauId),
        filiereId: filiereId ? Number(filiereId) : null,
        specialiteId: specialiteId ? Number(specialiteId) : null,
      }
    : undefined;
  /**
   * Règle active de la portée saisie : l'activation l'archivera (la version ouverte, si c'est
   * elle ; une autre règle, sinon). La cible d'un enregistrement n'est jamais active.
   */
  const remplacee = portee ? regleActiveDeLaPortee(regles, portee) : undefined;

  const libelles = Object.fromEntries(niveaux.map((n) => [String(n.id), n.libelle]));
  const codesUe = Object.fromEntries(ues.map((u) => [String(u.id), u.code]));
  const lecture = lectureEnClair(tl, {
    niveau: niveau?.libelle,
    arrivee,
    filiere: filiere?.code,
    specialite: specialite?.libelle,
    combinaison,
    conditions: conditions.map((c) => ({
      ...c,
      niveau: c.niveauId ? libelles[c.niveauId] : undefined,
      ue: c.ueId ? codesUe[c.ueId] : undefined,
    })),
  });

  const controles: Controle[] = [];
  const incompletes = conditions
    .map((c, i) => ({ i, lecture: schemaCondition.safeParse(c) }))
    .filter((c) => !c.lecture.success);
  if (incompletes.length === 0) {
    controles.push({ etat: "ok", texte: t("toutesConditionsCompletes") });
  }
  for (const { i, lecture: l } of incompletes) {
    controles.push({
      etat: "erreur",
      texte: t("conditionIncomplete", {
        numero: i + 1,
        message: traduire(l.error?.issues[0]?.message ?? t("incomplete")),
      }),
    });
  }
  conditions.forEach((c) => {
    if (!c.derogeable || c.seuilLimite === "" || c.operateur === "" || c.valeur === "") return;
    const [v, s] = [nombre(c.valeur), nombre(c.seuilLimite)];
    if (!Number.isFinite(v) || !Number.isFinite(s) || !seuilLimiteValide(c.operateur, v, s)) return;
    const sens = s < v ? "<" : ">";
    controles.push({
      etat: "ok",
      texte: t(sens === "<" ? "seuilInferieur" : "seuilSuperieur", {
        seuil: formaterNombre(tl, s),
        sens,
        valeur: formaterNombre(tl, v),
      }),
    });
  });
  if (niveau && !lectureSeule) {
    const nomPortee = `${niveau.libelle} · ${texteFiliere(tl, filiere?.code, specialite?.libelle)}`;
    if (!remplacee) {
      controles.push({ etat: "ok", texte: t("aucuneRegleActive", { nomPortee }) });
    } else if (remplacee.code === (regle?.code ?? code.trim().toUpperCase())) {
      controles.push({
        etat: "attention",
        texte: t("versionRemplaceraVersionFois", { numeroVersion, version: remplacee.version }),
      });
    } else {
      controles.push({
        etat: "attention",
        texte: t("regleActiveActiverArchivera", { code: remplacee.code, nomPortee }),
      });
    }
  }

  function placerErreurs(erreurs: Record<string, string> | undefined, message: string) {
    for (const [champ, texte] of Object.entries(erreurs ?? {})) {
      formulaire.setError(champ as FieldPath<ValeursRegle>, { message: texte });
    }
    formulaire.setError("root", { message });
  }

  function envoyer(valeurs: Sortie, activer: boolean) {
    setAConfirmer(null);
    demarrer(async () => {
      const resultat = await enregistrerRegle(cible, valeurs, activer);
      if (!resultat.ok) {
        // Brouillon enregistré, activation refusée : les envois suivants le modifient.
        setActivationRefusee(resultat.id !== undefined);
        if (resultat.id !== undefined) setCible({ type: "modification", id: resultat.id });
        placerErreurs(resultat.erreurs, resultat.message);
        return;
      }
      const nom = valeurs.code.toUpperCase();
      if (activer) {
        toast.success(t("regleActivee", { nom }), {
          description: `Version ${numeroVersion}, en vigueur au ${formaterDate(valeurs.dateEffet, "UTC")}.`,
        });
        router.push(ROUTES.regles);
        return;
      }
      toast.success(t("brouillonEnregistre2", { nom }));
      if (cible.type === "modification" && cible.id === resultat.id) {
        formulaire.reset(valeurs);
        router.refresh();
      } else {
        router.replace(routeRegle(resultat.id));
      }
    });
  }

  function demanderActivation(valeurs: Sortie) {
    if (remplacee) setAConfirmer(valeurs);
    else envoyer(valeurs, true);
  }

  function choisirNiveau(valeur: string) {
    formulaire.setValue("niveauId", valeur, { shouldValidate: true, shouldDirty: true });
    // Une filière qui ne couvre pas le nouveau niveau n'est plus proposée : on la retire.
    const couvre = filieresCouvrant(filieres, Number(valeur)).some(
      (f) => String(f.id) === formulaire.getValues("filiereId"),
    );
    if (!couvre) {
      formulaire.setValue("filiereId", "");
      formulaire.setValue("specialiteId", "");
    }
  }

  function choisirFiliere(valeur: string) {
    if (valeur.startsWith("s:")) {
      const s = specialites.find((sp) => `s:${sp.id}` === valeur);
      formulaire.setValue("filiereId", s ? String(s.filiere.id) : "", { shouldDirty: true });
      formulaire.setValue("specialiteId", s ? String(s.id) : "", { shouldDirty: true });
    } else {
      formulaire.setValue("filiereId", valeur.replace("f:", ""), { shouldDirty: true });
      formulaire.setValue("specialiteId", "", { shouldDirty: true });
    }
    formulaire.clearErrors("filiereId");
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;
  const titre = !regle
    ? t("nouvelleReglePassage")
    : lectureSeule
      ? t("regle", { code: regle.code })
      : t("modifierRegle", { code: regle.code });
  const description = !regle
    ? t("regleAppliqueEtudiantsNiveau")
    : t("descriptionRegle", {
        portee: porteeRegle(tl, regle),
        version: regle.version,
        statut: texte(STATUT_REGLE[regle.statut].libelle).toLowerCase(),
        depuis: regle.dateActivation ? formaterDate(regle.dateActivation) : "aucun",
      });
  /** Statut de la version que l'écran montre : celle ouverte, ou le brouillon à venir. */
  const statutAffiche: StatutVersion =
    regle && numeroVersion === regle.version ? regle.statut : "BROUILLON";
  const libelleActivation =
    numeroVersion === 1 ? t("activerRegle") : t("activerVersion", { numeroVersion });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.regles}>{t("reglesParametres")}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{regle ? regle.code : t("nouvelleRegle")}</BreadcrumbPage>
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
            {activationRefusee ? t("reglePeutEtreActivee") : t("regleEteEnregistree")}
          </AlertTitle>
          <AlertDescription>{erreurGenerale}</AlertDescription>
        </Alert>
      ) : regle?.statut === "ARCHIVEE" ? (
        <Alert variant="info">
          <AlertTitle>{t("versionArchivee")}</AlertTitle>
          <AlertDescription>{t("elleResteRattacheeDeliberations")}</AlertDescription>
        </Alert>
      ) : !peutGerer ? (
        <Alert variant="info">
          <AlertDescription>{t("lectureSeuleVotreRole")}</AlertDescription>
        </Alert>
      ) : regle?.statut === "ACTIVE" ? (
        <Alert variant="warning">
          <AlertTitle>{t("regleActiveExistePortee")}</AlertTitle>
          <AlertDescription>
            {t("regleActiveDetail", {
              numero: numeroVersion,
              code: regle.code,
              version: regle.version,
            })}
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
                <CardDescription>{t("uneSeuleRegleActive")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={formulaire.control}
                  name="niveauId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("niveauDepart")}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={choisirNiveau}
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
                <FormItem>
                  <FormLabel>{t("niveauArrivee")}</FormLabel>
                  <Input
                    disabled
                    value={
                      arrivee === undefined
                        ? ""
                        : arrivee === null
                          ? t("finParcours")
                          : t("niveauSuivant", { niveau: arrivee })
                    }
                    placeholder={t("deduitNiveauDepart")}
                    aria-label={t("niveauArrivee")}
                  />
                  <FormDescription>{t("deduitNiveauDepart2")}</FormDescription>
                </FormItem>
                <FormField
                  control={formulaire.control}
                  name="filiereId"
                  render={({ fieldState }) => (
                    <FormItem>
                      <FormLabel>{t("filiereOuSpecialite")}</FormLabel>
                      <FormControl>
                        <Combobox
                          options={optionsFiliere}
                          value={choixFiliere(filiereId, specialiteId)}
                          onValueChange={choisirFiliere}
                          placeholder={niveauId ? t("toutesFilieres") : t("choisissezAbordNiveau")}
                          searchPlaceholder={t("rechercherFiliere")}
                          emptyText={t("aucuneFiliereCouvreNiveau")}
                          aria-invalid={fieldState.invalid}
                          disabled={lectureSeule || porteeFigee || !niveauId}
                        />
                      </FormControl>
                      <FormDescription>{t("laissezVideToutesFilieres")}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="dateEffet"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("dateEffet")}</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={depuisIso(field.value)}
                          onValueChange={(d) => field.onChange(versIso(d))}
                          placeholder={t("choisirDate")}
                          disabled={lectureSeule}
                        />
                      </FormControl>
                      <FormDescription>{t("deliberationsOuvertesPartirDate")}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("code")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="off"
                          disabled={lectureSeule || codeFige}
                          className="uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="libelle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("libelle")}</FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" disabled={lectureSeule} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>{t("lectureClair")}</CardTitle>
                <Badge variant={STATUT_REGLE[statutAffiche].variante}>
                  {t("versionStatut", {
                    version: numeroVersion,
                    statut: texte(STATUT_REGLE[statutAffiche].libelle).toLowerCase(),
                  })}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div
                  className="flex flex-col gap-2 rounded-(--radius-card) bg-black/4 p-4 text-sm dark:bg-white/6"
                  aria-live="polite"
                >
                  <p className="font-medium text-fg-primary">{lecture.titre}</p>
                  <ol className="flex flex-col gap-1.5">
                    {lecture.conditions.map((texte, i) => (
                      <li key={i} className="flex flex-col gap-1.5">
                        {i > 0 ? (
                          <span className="text-xs font-medium text-brand-blue">
                            {lecture.combinaison}
                          </span>
                        ) : null}
                        <span className="text-fg-secondary">
                          {i + 1}. {texte}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <section className="flex flex-col gap-2">
                  <h3 className="text-sm font-medium text-fg-primary">{t("controlesCoherence")}</h3>
                  <ul className="flex flex-col gap-1.5 text-xs">
                    {controles.map((c, i) => (
                      <li
                        key={i}
                        className={`flex items-start gap-2 ${
                          c.etat === "erreur"
                            ? "text-status-danger"
                            : c.etat === "attention"
                              ? "text-badge-orange"
                              : "text-fg-secondary"
                        }`}
                      >
                        {ICONE_CONTROLE[c.etat]}
                        {c.texte}
                      </li>
                    ))}
                  </ul>
                </section>

                {versions.length > 0 ? (
                  <section className="flex flex-col gap-2">
                    <h3 className="text-sm font-medium text-fg-primary">
                      {t("historiqueVersions")}
                    </h3>
                    <Timeline>
                      {versions.map((v) => (
                        <TimelineItem
                          key={v.id}
                          tone={TON_VERSION[v.statut]}
                          title={
                            v.id === regle?.id ? (
                              <span>
                                {t("versionStatut", {
                                  version: v.version,
                                  statut: texte(STATUT_REGLE[v.statut].libelle).toLowerCase(),
                                })}{" "}
                                <span className="font-normal text-fg-tertiary">{t("ouverte")}</span>
                              </span>
                            ) : (
                              <Link href={routeRegle(v.id)} className="hover:underline">
                                {t("versionStatut", {
                                  version: v.version,
                                  statut: texte(STATUT_REGLE[v.statut].libelle).toLowerCase(),
                                })}
                              </Link>
                            )
                          }
                          time={v.dateActivation ? formaterDate(v.dateActivation) : t("enCours")}
                        >
                          {t("effetAu", { date: formaterDate(v.dateEffet, "UTC") })}
                          {v.deliberations > 0 ? t("nDeliberations", { n: v.deliberations }) : ""}
                        </TimelineItem>
                      ))}
                    </Timeline>
                  </section>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <ConditionsRegle
            formulaire={formulaire}
            niveaux={optionsNiveau}
            ues={optionsUe}
            lectureSeule={lectureSeule}
          />

          <PageActions start={lectureSeule ? undefined : t("champsMarquesAsterisqueObligatoires")}>
            {lectureSeule ? (
              <Link href={ROUTES.regles} className={buttonVariants({ variant: "secondary" })}>
                {t("retourRegles")}
              </Link>
            ) : (
              <>
                <Link href={ROUTES.regles} className={buttonVariants({ variant: "ghost" })}>
                  {t("annuler")}
                </Link>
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
          </PageActions>
        </form>
      </Form>

      <AlertDialog open={aConfirmer !== null} onOpenChange={(o) => !o && setAConfirmer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("activerDe", {
                action: libelleActivation,
                code: (aConfirmer?.code ?? code).toUpperCase(),
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("sAppliqueraA", {
                niveau: niveau?.libelle ?? t("ceNiveau"),
                date: formaterDate(aConfirmer?.dateEffet ?? null, "UTC"),
              })}{" "}
              {remplacee
                ? t("regleVersionSeraArchivee", {
                    code: remplacee.code,
                    version: remplacee.version,
                  })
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
