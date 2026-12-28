"use client";

import { Plus, X } from "lucide-react";
import { useMemo } from "react";
import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { COMBINAISON, OPERATEUR, VARIABLE } from "../libelles";
import { nouvelleCondition, type schemaRegle, type ValeursRegle } from "../schemas";
import {
  OPERATEURS_COMPARAISON,
  OPERATEURS_LOGIQUES,
  VARIABLES_REGLE,
  type OperateurLogique,
  type VariableRegle,
} from "../types";

type Formulaire = UseFormReturn<ValeursRegle, unknown, z.output<typeof schemaRegle>>;

/** Grille commune à l'en-tête et aux lignes, sur grand écran. */
const GRILLE =
  "lg:grid lg:grid-cols-[1.75rem_minmax(9rem,1.3fr)_minmax(9rem,1fr)_6.5rem_6.5rem_6.5rem_6.5rem_2.25rem] lg:items-start lg:gap-3";

/**
 * Conditions d'une règle (maquette 4) : une ligne par condition (variable, niveau ou UE visés,
 * opérateur, valeur, dérogeable, seuil limite), combinées toutes par ET ou toutes par OU. Aucune
 * valeur n'est proposée d'office (BNF02).
 */
export function ConditionsRegle({
  formulaire,
  niveaux,
  ues,
  lectureSeule,
}: {
  formulaire: Formulaire;
  niveaux: readonly { value: string; label: string }[];
  ues: readonly ComboboxOption[];
  lectureSeule: boolean;
}) {
  const texte = useTexte();
  const t = useTranslations("regles.ecrans");
  const conditions = useFieldArray({ control: formulaire.control, name: "conditions" });
  const valeurs = useWatch({ control: formulaire.control, name: "conditions" });
  const erreurListe =
    formulaire.formState.errors.conditions?.message ??
    formulaire.formState.errors.conditions?.root?.message;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{t("conditions")}</CardTitle>
          <CardDescription>{t("conditionsDetail")}</CardDescription>
        </div>
        <FormField
          control={formulaire.control}
          name="combinaison"
          render={({ field }) => (
            <div className="flex items-center gap-3">
              <span id="libelle-combinaison" className="text-sm text-fg-secondary">
                {t("combiner")}
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                value={field.value}
                onValueChange={(v) => v && field.onChange(v as OperateurLogique)}
                aria-labelledby="libelle-combinaison"
                disabled={lectureSeule}
              >
                {OPERATEURS_LOGIQUES.map((o) => (
                  <ToggleGroupItem key={o} value={o}>
                    {texte(COMBINAISON[o])}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className={`hidden px-3 text-xs text-fg-tertiary ${GRILLE}`} aria-hidden>
          <span>#</span>
          <span>{t("variable")}</span>
          <span>{t("porte")}</span>
          <span>{t("operateur")}</span>
          <span>{t("valeur")}</span>
          <span>{t("derogeable")}</span>
          <span>{t("seuilLimite")}</span>
          <span />
        </div>

        <ol className="flex flex-col gap-3">
          {conditions.fields.map((ligne, i) => (
            <LigneCondition
              key={ligne.id}
              index={i}
              formulaire={formulaire}
              variable={valeurs[i]?.variable ?? ""}
              derogeable={valeurs[i]?.derogeable ?? false}
              niveaux={niveaux}
              ues={ues}
              lectureSeule={lectureSeule}
              onRetirer={conditions.fields.length > 1 ? () => conditions.remove(i) : undefined}
            />
          ))}
        </ol>

        {erreurListe ? (
          <p role="alert" className="text-sm text-status-danger">
            {erreurListe}
          </p>
        ) : null}

        {lectureSeule ? null : (
          <Button
            type="button"
            variant="dashed"
            className="w-full"
            onClick={() => conditions.append(nouvelleCondition())}
          >
            <Plus />
            {t("ajouterCondition")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function LigneCondition({
  index,
  formulaire,
  variable,
  derogeable,
  niveaux,
  ues,
  lectureSeule,
  onRetirer,
}: {
  index: number;
  formulaire: Formulaire;
  variable: VariableRegle | "";
  derogeable: boolean;
  niveaux: readonly { value: string; label: string }[];
  ues: readonly ComboboxOption[];
  lectureSeule: boolean;
  onRetirer?: () => void;
}) {
  const texte = useTexte();
  const t = useTranslations("regles.ecrans");
  const numero = index + 1;
  const nom = <C extends string>(champ: C) => `conditions.${index}.${champ}` as const;
  const erreurs = formulaire.formState.errors.conditions?.[index];
  const enErreur = erreurs !== undefined;
  const optionsUe = useMemo(() => [...ues], [ues]);

  /** Une autre variable vide ce qui ne la concerne plus (niveau, UE, valeur Oui/Non). */
  function choisirVariable(suivante: VariableRegle) {
    const precedente = formulaire.getValues(nom("variable"));
    formulaire.setValue(nom("variable"), suivante, { shouldValidate: true, shouldDirty: true });
    if (suivante !== "DETTE_NIVEAU") formulaire.setValue(nom("niveauId"), "");
    if (suivante !== "UE_VALIDEE") formulaire.setValue(nom("ueId"), "");
    if (suivante === "UE_VALIDEE") {
      formulaire.setValue(nom("operateur"), "EGAL");
      formulaire.setValue(nom("valeur"), "");
    } else if (precedente === "UE_VALIDEE") {
      formulaire.setValue(nom("operateur"), "");
      formulaire.setValue(nom("valeur"), "");
    }
  }

  return (
    <li
      aria-label={`Condition ${numero}`}
      className={`flex flex-col gap-3 rounded-(--radius-card) border p-3 ${GRILLE} ${
        enErreur ? "border-status-danger/60" : "border-border-subtle"
      }`}
    >
      <span
        aria-hidden
        className="flex size-6 items-center justify-center rounded-full bg-black/6 text-xs text-fg-secondary lg:mt-1.5 dark:bg-white/10"
      >
        {numero}
      </span>

      <FormField
        control={formulaire.control}
        name={nom("variable")}
        render={({ field }) => (
          <FormItem>
            <Select
              value={field.value}
              onValueChange={(v) => choisirVariable(v as VariableRegle)}
              disabled={lectureSeule}
            >
              <FormControl>
                <SelectTrigger aria-label={t("variableCondition", { numero })}>
                  <SelectValue placeholder={t("choisirVariable")} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {VARIABLES_REGLE.map((v) => (
                  <SelectItem key={v} value={v}>
                    {texte(VARIABLE[v].libelle)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      {variable === "DETTE_NIVEAU" ? (
        <FormField
          control={formulaire.control}
          name={nom("niveauId")}
          render={({ field }) => (
            <FormItem>
              <Select value={field.value} onValueChange={field.onChange} disabled={lectureSeule}>
                <FormControl>
                  <SelectTrigger aria-label={t("niveauViseCondition", { numero })}>
                    <SelectValue placeholder={t("choisirNiveau")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {niveaux.map((n) => (
                    <SelectItem key={n.value} value={n.value}>
                      {n.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : variable === "UE_VALIDEE" ? (
        <FormField
          control={formulaire.control}
          name={nom("ueId")}
          render={({ field, fieldState }) => (
            <FormItem>
              <FormControl>
                <Combobox
                  options={optionsUe}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder={t("choisirUe")}
                  searchPlaceholder={t("rechercherUe")}
                  emptyText={t("aucuneUeCompletezCatalogue")}
                  aria-invalid={fieldState.invalid}
                  disabled={lectureSeule}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : (
        <Input disabled value="" placeholder="—" aria-label={t("porteSansObjet")} />
      )}

      <FormField
        control={formulaire.control}
        name={nom("operateur")}
        render={({ field }) => (
          <FormItem>
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={lectureSeule || variable === "UE_VALIDEE"}
            >
              <FormControl>
                <SelectTrigger aria-label={t("operateurCondition", { numero })}>
                  <SelectValue placeholder="…" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {OPERATEURS_COMPARAISON.map((o) => (
                  <SelectItem key={o} value={o}>
                    {texte(OPERATEUR[o].libelle)}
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
        name={nom("valeur")}
        render={({ field }) => (
          <FormItem>
            {variable === "UE_VALIDEE" ? (
              <Select value={field.value} onValueChange={field.onChange} disabled={lectureSeule}>
                <FormControl>
                  <SelectTrigger aria-label={t("valeurCondition", { numero })}>
                    <SelectValue placeholder="…" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="1">{t("oui")}</SelectItem>
                  <SelectItem value="0">{t("non")}</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <FormControl>
                <Input
                  {...field}
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={lectureSeule}
                  aria-label={t("valeurCondition", { numero })}
                  rightItem={variable === "MOYENNE_ANNUELLE" ? "/ 20" : undefined}
                />
              </FormControl>
            )}
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={formulaire.control}
        name={nom("derogeable")}
        render={({ field }) => (
          <FormItem className="flex flex-row items-center gap-2 lg:mt-1.5">
            <FormControl>
              <Switch
                checked={field.value}
                onCheckedChange={(coche) => {
                  field.onChange(coche);
                  if (!coche) formulaire.setValue(nom("seuilLimite"), "", { shouldValidate: true });
                }}
                disabled={lectureSeule}
                aria-label={t("conditionDerogeable", { numero })}
              />
            </FormControl>
            <span className="text-sm text-fg-secondary" aria-hidden>
              {field.value ? t("oui") : t("non")}
            </span>
          </FormItem>
        )}
      />

      <FormField
        control={formulaire.control}
        name={nom("seuilLimite")}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <Input
                {...field}
                inputMode="decimal"
                autoComplete="off"
                placeholder={derogeable ? "" : "—"}
                disabled={lectureSeule || !derogeable}
                aria-label={t("seuilLimiteCondition", { numero })}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {onRetirer && !lectureSeule ? (
        <Button
          type="button"
          variant="ghost-muted"
          size="icon"
          onClick={onRetirer}
          aria-label={t("retirerCondition", { numero })}
        >
          <X />
        </Button>
      ) : (
        <span aria-hidden />
      )}
    </li>
  );
}
