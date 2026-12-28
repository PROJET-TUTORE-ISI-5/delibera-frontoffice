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

import { enregistrerClasse } from "../actions";
import { filieresCouvrant, optionsNiveaux, specialitesDes } from "../libelles";
import { schemaClasse, type ValeursClasse } from "../schemas";
import type { AnneeVue, ClasseVue, FiliereVue, Niveau, SpecialiteVue } from "../types";

type Sortie = z.output<typeof schemaClasse>;

/** Choix « aucune spécialité » : un SelectItem ne peut pas valoir "". */
const SANS_SPECIALITE = "aucune";

function valeursInitiales(
  classe: ClasseVue | undefined,
  anneeId: number,
  niveauId: number | undefined,
): ValeursClasse {
  if (!classe) {
    return {
      anneeId: String(anneeId),
      libelle: "",
      niveauId: niveauId === undefined ? "" : String(niveauId),
      filiereId: "",
      specialiteId: "",
    };
  }
  return {
    anneeId: String(classe.anneeId),
    libelle: classe.libelle,
    niveauId: String(classe.niveau.id),
    filiereId: String(classe.filiere.id),
    specialiteId: classe.specialite ? String(classe.specialite.id) : "",
  };
}

/**
 * CU01 – « Nouvelle classe » et « Modifier la classe » : libellé unique dans l'année, niveau,
 * filière qui couvre ce niveau, spécialité éventuelle de cette filière. L'année ne change pas.
 */
export function DialogueClasse({
  classe,
  annee,
  niveauId,
  niveaux,
  filieres,
  specialites,
  onFermer,
}: {
  /** Absente pour une création. */
  classe?: ClasseVue;
  /** Année affichée : celle de la classe. */
  annee: AnneeVue;
  /** Niveau proposé pour une création (filtre de l'onglet). */
  niveauId?: number;
  niveaux: readonly Niveau[];
  filieres: readonly FiliereVue[];
  specialites: readonly SpecialiteVue[];
  onFermer: () => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const creation = !classe;
  const formulaire = useForm<ValeursClasse, unknown, Sortie>({
    resolver: useResolveurZod(schemaClasse),
    defaultValues: valeursInitiales(classe, annee.id, niveauId),
  });
  const [niveauSaisi, filiereSaisie] = useWatch({
    control: formulaire.control,
    name: ["niveauId", "filiereId"],
  });
  const optionsNiveau = useMemo(() => optionsNiveaux(niveaux), [niveaux]);
  const filieresProposees = useMemo(
    () => (niveauSaisi ? filieresCouvrant(filieres, Number(niveauSaisi)) : []),
    [filieres, niveauSaisi],
  );
  const specialitesProposees = useMemo(
    () => (filiereSaisie ? specialitesDes(specialites, [Number(filiereSaisie)]) : []),
    [specialites, filiereSaisie],
  );

  function choisirNiveau(valeur: string) {
    formulaire.setValue("niveauId", valeur, { shouldValidate: true });
    const filiere = formulaire.getValues("filiereId");
    if (
      filiere &&
      !filieresCouvrant(filieres, Number(valeur)).some((f) => String(f.id) === filiere)
    ) {
      formulaire.setValue("filiereId", "");
      formulaire.setValue("specialiteId", "");
    }
  }

  function choisirFiliere(valeur: string) {
    formulaire.setValue("filiereId", valeur, { shouldValidate: true });
    formulaire.setValue("specialiteId", "");
  }

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerClasse(classe?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursClasse, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation
          ? t("classeCreee", { libelle: valeurs.libelle })
          : t("classeEnregistree", { libelle: valeurs.libelle }),
      );
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{creation ? t("nouvelleClasse") : t("modifierClasse")}</DialogTitle>
          <DialogDescription>{t("descClasse", { code: annee.code })}</DialogDescription>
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
              name="libelle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("libelle")}</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      autoFocus
                      maxLength={150}
                      placeholder={t("ing3Isi")}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formulaire.control}
              name="niveauId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("niveau")}</FormLabel>
                  <Select value={field.value} onValueChange={choisirNiveau}>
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
            <FormField
              control={formulaire.control}
              name="filiereId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("filiere")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={choisirFiliere}
                    disabled={filieresProposees.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            niveauSaisi
                              ? filieresProposees.length === 0
                                ? t("aucuneFiliereCouvreNiveau")
                                : t("choisirFiliere")
                              : t("choisissezAbordNiveau")
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {filieresProposees.map((f) => (
                        <SelectItem key={f.id} value={String(f.id)}>
                          {f.libelle} ({f.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>{t("seulesFilieresCouvrentNiveau")}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formulaire.control}
              name="specialiteId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("specialite")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(v) => field.onChange(v === SANS_SPECIALITE ? "" : v)}
                    disabled={specialitesProposees.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t("aucuneSpecialite")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={SANS_SPECIALITE}>{t("aucuneSpecialite")}</SelectItem>
                      {specialitesProposees.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.libelle} ({s.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? t("creerClasse") : t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
