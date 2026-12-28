"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useMemo, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { toast } from "@/components/ui/toast";

import { enregistrerFiliere } from "../actions";
import { niveauxDuCycle } from "../libelles";
import { schemaFiliere, type ValeursFiliere } from "../schemas";
import type { Cycle, FiliereVue, Niveau } from "../types";
import { CasesACocher } from "./cases-a-cocher";

type Sortie = z.output<typeof schemaFiliere>;

function valeursInitiales(
  filiere: FiliereVue | undefined,
  cycleId: number | undefined,
): ValeursFiliere {
  if (!filiere) {
    return {
      code: "",
      libelle: "",
      cycleId: cycleId === undefined ? "" : String(cycleId),
      niveauIds: [],
    };
  }
  return {
    code: filiere.code,
    libelle: filiere.libelle,
    cycleId: String(filiere.cycle.id),
    niveauIds: filiere.niveaux.map((n) => String(n.id)),
  };
}

/**
 * CU01 – « Nouvelle filière » et « Modifier la filière ». Une filière ne couvre que des niveaux de
 * son cycle, au moins un ; son cycle ne change plus après la création. L'API refuse de retirer un
 * niveau qu'une classe ou une maquette utilise (NIVEAU_UTILISE).
 */
export function DialogueFiliere({
  filiere,
  cycleId,
  cycles,
  niveaux,
  onFermer,
  onEnregistre,
}: {
  /** Absente pour une création. */
  filiere?: FiliereVue;
  /** Cycle proposé pour une création (cycle ouvert à l'écran). */
  cycleId?: number;
  cycles: readonly Cycle[];
  niveaux: readonly Niveau[];
  onFermer: () => void;
  onEnregistre: (cycleId: number) => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursFiliere, unknown, Sortie>({
    resolver: useResolveurZod(schemaFiliere),
    defaultValues: valeursInitiales(filiere, cycleId),
  });
  const creation = !filiere;
  const cycleSaisi = useWatch({ control: formulaire.control, name: "cycleId" });
  const options = useMemo(
    () =>
      cycleSaisi
        ? niveauxDuCycle(niveaux, Number(cycleSaisi)).map((n) => ({
            value: String(n.id),
            label: n.libelle,
            description: n.code,
          }))
        : [],
    [niveaux, cycleSaisi],
  );

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerFiliere(filiere?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursFiliere, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation
          ? t("filiereCreee", { libelle: valeurs.libelle })
          : t("filiereEnregistree", { libelle: valeurs.libelle }),
      );
      onEnregistre(Number(valeurs.cycleId));
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{creation ? t("nouvelleFiliere") : t("modifierFiliere")}</DialogTitle>
          <DialogDescription>{t("descFiliere")}</DialogDescription>
        </DialogHeader>

        <Form {...formulaire}>
          <form
            onSubmit={formulaire.handleSubmit(envoyer)}
            className="flex flex-col gap-4"
            noValidate
          >
            {erreurGenerale ? (
              <Alert variant="danger" role="alert">
                <AlertDescription>{erreurGenerale}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              control={formulaire.control}
              name="cycleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("cycle")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(valeur) => {
                      field.onChange(valeur);
                      formulaire.setValue("niveauIds", []);
                    }}
                    disabled={!creation}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t("choisirCycle")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {cycles.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.libelle} ({c.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!creation ? <FormDescription>{t("cycleFiliereChange")}</FormDescription> : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-3 sm:grid-cols-[0.6fr_1fr]">
              <FormField
                control={formulaire.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t("code")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" autoFocus maxLength={20} {...field} />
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
                      <Input autoComplete="off" maxLength={150} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={formulaire.control}
              name="niveauIds"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CasesACocher
                      legende={t("niveauxCouverts")}
                      requis
                      options={options}
                      valeurs={field.value}
                      onValeursChange={field.onChange}
                      vide={cycleSaisi ? t("cycleEncoreNiveau") : t("choisissezAbordCycle")}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? t("creerFiliere") : t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
