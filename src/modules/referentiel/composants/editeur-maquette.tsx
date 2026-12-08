"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useTransition } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldPath,
  type UseFormReturn,
} from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";

import { enregistrerMaquette } from "../actions";
import {
  filieresCouvrant,
  formaterPourcentage,
  NATURE_EVALUATION,
  optionsNiveaux,
  parCode,
  specialitesDes,
} from "../libelles";
import {
  schemaMaquette,
  totalHorsRattrapage,
  type ValeursEnseignement,
  type ValeursMaquette,
  type ValeursTypeEvaluation,
} from "../schemas";
import {
  NATURES_EVALUATION,
  type AnneeVue,
  type ElementCatalogueVue,
  type FiliereVue,
  type MaquetteVue,
  type Niveau,
  type SemestreVue,
  type SpecialiteVue,
} from "../types";
import { CasesACocher } from "./cases-a-cocher";

type Sortie = z.output<typeof schemaMaquette>;

/** 33.33 → « 33,33 » : la saisie suit l'écriture française. */
function saisiePourcentage(pourcentage: number): string {
  return String(pourcentage).replace(".", ",");
}

function nouveauType(dejaPris: readonly ValeursTypeEvaluation[] = []): ValeursTypeEvaluation {
  const nature = NATURES_EVALUATION.find((n) => !dejaPris.some((t) => t.nature === n)) ?? "CC";
  return { nature, libelle: "", pourcentage: "" };
}

function nouvelEnseignement(): ValeursEnseignement {
  return { ecId: "", credits: "", typesEvaluation: [nouveauType()] };
}

function valeursInitiales(
  maquette: MaquetteVue | undefined,
  niveauId: number | undefined,
  semestres: readonly SemestreVue[],
): ValeursMaquette {
  if (!maquette) {
    return {
      ueId: "",
      niveauId: niveauId === undefined ? "" : String(niveauId),
      semestreId: semestres.length === 1 ? String(semestres[0]!.id) : "",
      obligatoire: true,
      filiereIds: [],
      specialiteIds: [],
      enseignements: [nouvelEnseignement()],
    };
  }
  return {
    ueId: String(maquette.ue.id),
    niveauId: String(maquette.niveau.id),
    semestreId: String(maquette.semestre.id),
    obligatoire: maquette.obligatoire,
    filiereIds: maquette.filieres.map((f) => String(f.id)),
    specialiteIds: maquette.specialites.map((s) => String(s.id)),
    enseignements: maquette.enseignements.map((e) => ({
      ecId: String(e.ec.id),
      credits: String(e.credits),
      typesEvaluation: e.typesEvaluation.map((t) => ({
        nature: t.nature,
        libelle: t.libelle,
        pourcentage: saisiePourcentage(t.pourcentage),
      })),
    })),
  };
}

function options(elements: readonly ElementCatalogueVue[]): ComboboxOption[] {
  return parCode(elements).map((e) => ({ value: String(e.id), label: `${e.code} · ${e.libelle}` }));
}

/**
 * CU01 – « Programmer une UE » et « Modifier l'UE programmée » : l'UE, son niveau, son semestre (donc
 * son année), ses filières (celles qui couvrent le niveau) et ses spécialités éventuelles, puis ses
 * enseignements (EC, crédits) et leurs types d'évaluation. Les crédits de l'UE sont calculés par
 * l'API ; un total de pourcentages hors rattrapage différent de 100 est signalé sans bloquer.
 */
export function EditeurMaquette({
  maquette,
  annee,
  niveauId,
  semestres,
  niveaux,
  filieres,
  specialites,
  ues,
  ecs,
  onFermer,
}: {
  /** Absente pour une création. */
  maquette?: MaquetteVue;
  annee: AnneeVue;
  /** Niveau proposé pour une création (filtre de l'onglet). */
  niveauId?: number;
  /** Semestres de l'année. */
  semestres: readonly SemestreVue[];
  niveaux: readonly Niveau[];
  filieres: readonly FiliereVue[];
  specialites: readonly SpecialiteVue[];
  ues: readonly ElementCatalogueVue[];
  ecs: readonly ElementCatalogueVue[];
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const creation = !maquette;
  const formulaire = useForm<ValeursMaquette, unknown, Sortie>({
    resolver: zodResolver(schemaMaquette),
    defaultValues: valeursInitiales(maquette, niveauId, semestres),
  });
  const enseignements = useFieldArray({ control: formulaire.control, name: "enseignements" });
  const [niveauSaisi, filieresSaisies] = useWatch({
    control: formulaire.control,
    name: ["niveauId", "filiereIds"],
  });

  const optionsUe = useMemo(() => options(ues), [ues]);
  const optionsEc = useMemo(() => options(ecs), [ecs]);
  const optionsNiveau = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const filieresProposees = useMemo(
    () => (niveauSaisi ? filieresCouvrant(filieres, Number(niveauSaisi)) : []),
    [filieres, niveauSaisi],
  );
  const specialitesProposees = useMemo(
    () => specialitesDes(specialites, filieresSaisies.map(Number)),
    [specialites, filieresSaisies],
  );
  const semestresTries = useMemo(() => [...semestres].sort((a, b) => a.rang - b.rang), [semestres]);

  /** Garde les spécialités des filières choisies. */
  function garderSpecialites(filiereIds: readonly string[]) {
    const permises = specialitesDes(specialites, filiereIds.map(Number)).map((s) => String(s.id));
    formulaire.setValue(
      "specialiteIds",
      formulaire.getValues("specialiteIds").filter((id) => permises.includes(id)),
    );
  }

  function choisirNiveau(valeur: string) {
    formulaire.setValue("niveauId", valeur, { shouldValidate: true });
    // Une filière qui ne couvre pas le nouveau niveau n'est plus proposée : on la retire.
    const permises = filieresCouvrant(filieres, Number(valeur)).map((f) => String(f.id));
    const gardees = formulaire.getValues("filiereIds").filter((id) => permises.includes(id));
    formulaire.setValue("filiereIds", gardees);
    garderSpecialites(gardees);
  }

  function choisirFilieres(valeurs: string[]) {
    formulaire.setValue("filiereIds", valeurs, { shouldValidate: true });
    garderSpecialites(valeurs);
  }

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerMaquette(maquette?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as FieldPath<ValeursMaquette>, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      const ue = ues.find((u) => String(u.id) === valeurs.ueId);
      const nom = ue ? `UE ${ue.code}` : "UE";
      toast.success(creation ? `${nom} programmée` : `${nom} enregistrée`);
      onFermer();
    });
  }

  const erreurs = formulaire.formState.errors;
  const erreurGenerale = erreurs.root?.message;
  const erreurEnseignements =
    erreurs.enseignements?.message ?? erreurs.enseignements?.root?.message;

  return (
    <Sheet open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <SheetContent className="w-full sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{creation ? "Programmer une UE" : "Modifier l’UE programmée"}</SheetTitle>
          <SheetDescription>
            Maquette {annee.code}. Les crédits de l’UE sont la somme de ses enseignements, calculée
            par le serveur.
          </SheetDescription>
        </SheetHeader>

        <Form {...formulaire}>
          <form
            onSubmit={formulaire.handleSubmit(envoyer)}
            className="flex min-h-0 flex-1 flex-col"
            noValidate
          >
            <SheetBody className="flex flex-col gap-5 pb-5">
              {erreurGenerale ? (
                <Alert variant="danger" role="alert">
                  <AlertDescription>{erreurGenerale}</AlertDescription>
                </Alert>
              ) : null}

              <FormField
                control={formulaire.control}
                name="ueId"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel required>Unité d’enseignement</FormLabel>
                    <FormControl>
                      <Combobox
                        options={optionsUe}
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Choisir l’UE"
                        searchPlaceholder="Rechercher une UE…"
                        emptyText="Aucune UE : complétez le catalogue."
                        aria-invalid={fieldState.invalid}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  control={formulaire.control}
                  name="niveauId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Niveau</FormLabel>
                      <Select value={field.value} onValueChange={choisirNiveau}>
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
                <FormField
                  control={formulaire.control}
                  name="semestreId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Semestre</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Choisir le semestre" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {semestresTries.map((s) => (
                            <SelectItem key={s.id} value={String(s.id)}>
                              {s.libelle}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={formulaire.control}
                name="obligatoire"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-3 rounded-(--radius-row) border border-border-subtle p-3">
                    <div className="flex flex-col gap-0.5">
                      <FormLabel>UE obligatoire</FormLabel>
                      <FormDescription>Sinon, l’UE est optionnelle.</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={formulaire.control}
                name="filiereIds"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <CasesACocher
                        legende="Filières"
                        requis
                        options={filieresProposees.map((f) => ({
                          value: String(f.id),
                          label: f.libelle,
                          description: f.code,
                        }))}
                        valeurs={field.value}
                        onValeursChange={choisirFilieres}
                        vide={
                          niveauSaisi
                            ? "Aucune filière ne couvre ce niveau."
                            : "Choisissez d’abord le niveau."
                        }
                      />
                    </FormControl>
                    <FormDescription>Seules les filières qui couvrent le niveau.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {specialitesProposees.length > 0 ? (
                <FormField
                  control={formulaire.control}
                  name="specialiteIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <CasesACocher
                          legende="Spécialités"
                          options={specialitesProposees.map((s) => ({
                            value: String(s.id),
                            label: s.libelle,
                            description: s.code,
                          }))}
                          valeurs={field.value}
                          onValeursChange={field.onChange}
                          vide=""
                        />
                      </FormControl>
                      <FormDescription>
                        Sans spécialité cochée, l’UE vaut pour toutes les spécialités de ses
                        filières.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}

              <section aria-labelledby="titre-enseignements" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 id="titre-enseignements" className="text-sm font-medium text-fg-primary">
                    Enseignements
                  </h3>
                  <Button
                    type="button"
                    variant="dashed"
                    size="sm"
                    onClick={() => enseignements.append(nouvelEnseignement())}
                  >
                    <Plus />
                    Ajouter un EC
                  </Button>
                </div>
                {erreurEnseignements ? (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#d42422] dark:text-[#ff9d9b]"
                  >
                    {erreurEnseignements}
                  </p>
                ) : null}
                {enseignements.fields.map((champ, index) => (
                  <BlocEnseignement
                    key={champ.id}
                    formulaire={formulaire}
                    index={index}
                    optionsEc={optionsEc}
                    retirable={enseignements.fields.length > 1}
                    onRetirer={() => enseignements.remove(index)}
                  />
                ))}
              </section>
            </SheetBody>

            <SheetFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? "Programmer l’UE" : "Enregistrer"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}

/** Un enseignement : son EC, ses crédits et ses types d'évaluation. */
function BlocEnseignement({
  formulaire,
  index,
  optionsEc,
  retirable,
  onRetirer,
}: {
  formulaire: UseFormReturn<ValeursMaquette, unknown, Sortie>;
  index: number;
  optionsEc: ComboboxOption[];
  retirable: boolean;
  onRetirer: () => void;
}) {
  const control: Control<ValeursMaquette, unknown, Sortie> = formulaire.control;
  const types = useFieldArray({ control, name: `enseignements.${index}.typesEvaluation` });
  const saisis = useWatch({ control, name: `enseignements.${index}.typesEvaluation` });
  const total = totalHorsRattrapage(saisis);
  const erreurTypes =
    formulaire.formState.errors.enseignements?.[index]?.typesEvaluation?.message ??
    formulaire.formState.errors.enseignements?.[index]?.typesEvaluation?.root?.message;
  const numero = index + 1;

  return (
    <fieldset className="flex flex-col gap-3 rounded-(--radius-row) border border-border-subtle p-3">
      <legend className="sr-only">Enseignement {numero}</legend>
      <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_auto]">
        <FormField
          control={control}
          name={`enseignements.${index}.ecId`}
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel required>EC {numero}</FormLabel>
              <FormControl>
                <Combobox
                  options={optionsEc}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Choisir l’EC"
                  searchPlaceholder="Rechercher un EC…"
                  emptyText="Aucun EC : complétez le catalogue."
                  aria-invalid={fieldState.invalid}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`enseignements.${index}.credits`}
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Crédits</FormLabel>
              <FormControl>
                <Input inputMode="numeric" autoComplete="off" maxLength={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mt-6"
          aria-label={`Retirer l’enseignement ${numero}`}
          disabled={!retirable}
          onClick={onRetirer}
        >
          <Trash2 />
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-fg-secondary">Types d’évaluation</p>
        {types.fields.map((champ, rang) => (
          <div
            key={champ.id}
            className="grid items-start gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_6rem_auto]"
          >
            <FormField
              control={control}
              name={`enseignements.${index}.typesEvaluation.${rang}.nature`}
              render={({ field }) => (
                <FormItem>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger aria-label={`Nature ${rang + 1} de l’EC ${numero}`}>
                        <SelectValue placeholder="Nature" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {NATURES_EVALUATION.map((n) => (
                        <SelectItem key={n} value={n}>
                          {NATURE_EVALUATION[n]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name={`enseignements.${index}.typesEvaluation.${rang}.libelle`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      aria-label={`Libellé ${rang + 1} de l’EC ${numero}`}
                      autoComplete="off"
                      maxLength={100}
                      placeholder="Libellé (Devoir 1, Examen…)"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name={`enseignements.${index}.typesEvaluation.${rang}.pourcentage`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      aria-label={`Pourcentage ${rang + 1} de l’EC ${numero}`}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={6}
                      placeholder="%"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Retirer le type d’évaluation ${rang + 1} de l’EC ${numero}`}
              disabled={types.fields.length === 1}
              onClick={() => types.remove(rang)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => types.append(nouveauType(saisis))}
          >
            <Plus />
            Ajouter un type d’évaluation
          </Button>
          {/* Signalé dès la première saisie ; l'envoi reste possible, l'API juge. */}
          {total > 0 && total !== 100 ? (
            <p role="status" className="text-xs text-badge-orange">
              Hors rattrapage, les pourcentages font {formaterPourcentage(total)} au lieu de 100 %.
            </p>
          ) : null}
        </div>
        {erreurTypes ? (
          <p role="alert" className="text-xs font-medium text-[#d42422] dark:text-[#ff9d9b]">
            {erreurTypes}
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
