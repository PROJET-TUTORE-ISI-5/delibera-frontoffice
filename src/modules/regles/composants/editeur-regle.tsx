"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { Check, CircleAlert, CircleCheck, CircleX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import type { z } from "zod";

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
import { formaterDate } from "@/lib/format";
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
      { value: "", label: "Toutes les filières" },
      ...couvrant.map((f) => ({ value: `f:${f.id}`, label: `${f.code} · ${f.libelle}` })),
      ...specialitesDes(
        specialites,
        couvrant.map((f) => f.id),
      ).map((s) => ({ value: `s:${s.id}`, label: `${s.filiere.code} · ${s.libelle}` })),
    ];
  }, [filieres, specialites, niveauId]);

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
  const lecture = lectureEnClair({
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
    controles.push({ etat: "ok", texte: "Toutes les conditions sont complètes" });
  }
  for (const { i, lecture: l } of incompletes) {
    controles.push({
      etat: "erreur",
      texte: `Condition ${i + 1} : ${l.error?.issues[0]?.message ?? "incomplète"}`,
    });
  }
  conditions.forEach((c) => {
    if (!c.derogeable || c.seuilLimite === "" || c.operateur === "" || c.valeur === "") return;
    const [v, s] = [nombre(c.valeur), nombre(c.seuilLimite)];
    if (!Number.isFinite(v) || !Number.isFinite(s) || !seuilLimiteValide(c.operateur, v, s)) return;
    const sens = s < v ? "<" : ">";
    controles.push({
      etat: "ok",
      texte: `Seuil limite ${sens === "<" ? "inférieur" : "supérieur"} à la valeur (${formaterNombre(s)} ${sens} ${formaterNombre(v)})`,
    });
  });
  if (niveau && !lectureSeule) {
    const nomPortee = `${niveau.libelle} · ${texteFiliere(filiere?.code, specialite?.libelle)}`;
    if (!remplacee) {
      controles.push({ etat: "ok", texte: `Aucune règle active pour ${nomPortee}` });
    } else if (remplacee.code === (regle?.code ?? code.trim().toUpperCase())) {
      controles.push({
        etat: "attention",
        texte: `La version ${numeroVersion} remplacera la version ${remplacee.version} une fois activée`,
      });
    } else {
      controles.push({
        etat: "attention",
        texte: `La règle ${remplacee.code} est active pour ${nomPortee} : l’activer l’archivera.`,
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
        toast.success(`Règle ${nom} activée`, {
          description: `Version ${numeroVersion}, en vigueur au ${formaterDate(valeurs.dateEffet, "UTC")}.`,
        });
        router.push(ROUTES.regles);
        return;
      }
      toast.success(`Brouillon de ${nom} enregistré`);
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
    ? "Nouvelle règle de passage"
    : lectureSeule
      ? `Règle ${regle.code}`
      : `Modifier la règle ${regle.code}`;
  const description = !regle
    ? "La règle s’applique aux étudiants du niveau de départ à partir de sa date d’effet."
    : `${porteeRegle(regle)} · version ${regle.version} ${STATUT_REGLE[regle.statut].libelle.toLowerCase()}${
        regle.dateActivation ? ` depuis le ${formaterDate(regle.dateActivation)}` : ""
      }`;
  /** Statut de la version que l'écran montre : celle ouverte, ou le brouillon à venir. */
  const statutAffiche: StatutVersion =
    regle && numeroVersion === regle.version ? regle.statut : "BROUILLON";
  const libelleActivation =
    numeroVersion === 1 ? "Activer la règle" : `Activer la version ${numeroVersion}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.regles}>Règles et paramètres</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{regle ? regle.code : "Nouvelle règle"}</BreadcrumbPage>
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
            {activationRefusee
              ? "La règle ne peut pas être activée"
              : "La règle n’a pas été enregistrée"}
          </AlertTitle>
          <AlertDescription>{erreurGenerale}</AlertDescription>
        </Alert>
      ) : regle?.statut === "ARCHIVEE" ? (
        <Alert variant="info">
          <AlertTitle>Version archivée</AlertTitle>
          <AlertDescription>
            Elle reste rattachée aux délibérations qui l’ont figée et ne se modifie plus.
          </AlertDescription>
        </Alert>
      ) : !peutGerer ? (
        <Alert variant="info">
          <AlertDescription>
            Lecture seule : votre rôle ne permet pas de modifier les règles de passage.
          </AlertDescription>
        </Alert>
      ) : regle?.statut === "ACTIVE" ? (
        <Alert variant="warning">
          <AlertTitle>Une règle active existe pour cette portée</AlertTitle>
          <AlertDescription>
            Enregistrer crée la version {numeroVersion} de {regle.code}. La version {regle.version}{" "}
            reste rattachée aux délibérations déjà ouvertes.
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
                <CardTitle>Portée</CardTitle>
                <CardDescription>
                  Une seule règle active par niveau, filière et spécialité ; le niveau d’arrivée est
                  le niveau suivant.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={formulaire.control}
                  name="niveauId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Niveau de départ</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={choisirNiveau}
                        disabled={lectureSeule || porteeFigee}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Choisir le niveau" />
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
                  <FormLabel>Niveau d’arrivée</FormLabel>
                  <Input
                    disabled
                    value={
                      arrivee === undefined
                        ? ""
                        : arrivee === null
                          ? "Fin de parcours"
                          : `${arrivee} (niveau suivant)`
                    }
                    placeholder="Déduit du niveau de départ"
                    aria-label="Niveau d’arrivée"
                  />
                  <FormDescription>Déduit du niveau de départ.</FormDescription>
                </FormItem>
                <FormField
                  control={formulaire.control}
                  name="filiereId"
                  render={({ fieldState }) => (
                    <FormItem>
                      <FormLabel>Filière ou spécialité</FormLabel>
                      <FormControl>
                        <Combobox
                          options={optionsFiliere}
                          value={choixFiliere(filiereId, specialiteId)}
                          onValueChange={choisirFiliere}
                          placeholder={
                            niveauId ? "Toutes les filières" : "Choisissez d’abord le niveau"
                          }
                          searchPlaceholder="Rechercher une filière…"
                          emptyText="Aucune filière ne couvre ce niveau."
                          aria-invalid={fieldState.invalid}
                          disabled={lectureSeule || porteeFigee || !niveauId}
                        />
                      </FormControl>
                      <FormDescription>
                        Laissez vide pour toutes les filières du niveau.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="dateEffet"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Date d’effet</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={depuisIso(field.value)}
                          onValueChange={(d) => field.onChange(versIso(d))}
                          placeholder="Choisir la date"
                          disabled={lectureSeule}
                        />
                      </FormControl>
                      <FormDescription>
                        Délibérations ouvertes à partir de cette date.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Code</FormLabel>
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
                      <FormLabel required>Libellé</FormLabel>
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
                <CardTitle>Lecture en clair</CardTitle>
                <Badge variant={STATUT_REGLE[statutAffiche].variante}>
                  Version {numeroVersion} · {STATUT_REGLE[statutAffiche].libelle.toLowerCase()}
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
                  <h3 className="text-sm font-medium text-fg-primary">Contrôles de cohérence</h3>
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
                    <h3 className="text-sm font-medium text-fg-primary">Historique des versions</h3>
                    <Timeline>
                      {versions.map((v) => (
                        <TimelineItem
                          key={v.id}
                          tone={TON_VERSION[v.statut]}
                          title={
                            v.id === regle?.id ? (
                              <span>
                                Version {v.version} · {STATUT_REGLE[v.statut].libelle.toLowerCase()}{" "}
                                <span className="font-normal text-fg-tertiary">(ouverte)</span>
                              </span>
                            ) : (
                              <Link href={routeRegle(v.id)} className="hover:underline">
                                Version {v.version} · {STATUT_REGLE[v.statut].libelle.toLowerCase()}
                              </Link>
                            )
                          }
                          time={v.dateActivation ? formaterDate(v.dateActivation) : "en cours"}
                        >
                          Effet au {formaterDate(v.dateEffet, "UTC")}
                          {v.deliberations > 0
                            ? ` · ${v.deliberations} délibération${v.deliberations > 1 ? "s" : ""}`
                            : ""}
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

          <PageActions
            start={
              lectureSeule ? undefined : "Les champs marqués d’un astérisque sont obligatoires."
            }
          >
            {lectureSeule ? (
              <Link href={ROUTES.regles} className={buttonVariants({ variant: "secondary" })}>
                Retour aux règles
              </Link>
            ) : (
              <>
                <Link href={ROUTES.regles} className={buttonVariants({ variant: "ghost" })}>
                  Annuler
                </Link>
                <Button type="submit" variant="secondary" loading={enCours} disabled={enCours}>
                  Enregistrer le brouillon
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
              {libelleActivation} de {(aConfirmer?.code ?? code).toUpperCase()} ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Elle s’appliquera aux délibérations de {niveau?.libelle ?? "ce niveau"} ouvertes à
              partir du {formaterDate(aConfirmer?.dateEffet ?? null, "UTC")}.{" "}
              {remplacee
                ? `La règle ${remplacee.code} (version ${remplacee.version}) sera archivée et restera rattachée aux délibérations déjà ouvertes.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => aConfirmer && envoyer(aConfirmer, true)}>
              {libelleActivation}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
