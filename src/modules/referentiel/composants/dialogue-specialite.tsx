"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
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

import { enregistrerSpecialite } from "../actions";
import { schemaSpecialite, type ValeursSpecialite } from "../schemas";
import type { FiliereVue, SpecialiteVue } from "../types";

type Sortie = z.output<typeof schemaSpecialite>;

/**
 * CU01 – « Nouvelle spécialité » et « Modifier la spécialité ». La filière d'une spécialité ne
 * change plus après la création : seuls le code et le libellé se modifient.
 */
export function DialogueSpecialite({
  specialite,
  filiereId,
  filieres,
  onFermer,
}: {
  /** Absente pour une création. */
  specialite?: SpecialiteVue;
  /** Filière proposée pour une création. */
  filiereId?: number;
  /** Filières proposées (celles du cycle ouvert). */
  filieres: readonly FiliereVue[];
  onFermer: () => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const creation = !specialite;
  const formulaire = useForm<ValeursSpecialite, unknown, Sortie>({
    resolver: useResolveurZod(schemaSpecialite),
    defaultValues: specialite
      ? {
          filiereId: String(specialite.filiere.id),
          code: specialite.code,
          libelle: specialite.libelle,
        }
      : { filiereId: filiereId === undefined ? "" : String(filiereId), code: "", libelle: "" },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerSpecialite(specialite?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursSpecialite, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation
          ? t("specialiteCreee", { libelle: valeurs.libelle })
          : t("specialiteEnregistree", { libelle: valeurs.libelle }),
      );
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;
  // En modification, la filière (fixe) peut appartenir à un autre cycle que celui ouvert.
  const choix =
    specialite && !filieres.some((f) => f.id === specialite.filiere.id)
      ? [{ ...specialite.filiere }]
      : filieres;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{creation ? t("nouvelleSpecialite") : t("modifierSpecialite")}</DialogTitle>
          <DialogDescription>{t("specialitePreciseFiliereIsi")}</DialogDescription>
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
              name="filiereId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("filiere")}</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={!creation}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t("choisirFiliere")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {choix.map((f) => (
                        <SelectItem key={f.id} value={String(f.id)}>
                          {f.libelle} ({f.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!creation ? (
                    <FormDescription>{t("filiereSpecialiteChange")}</FormDescription>
                  ) : null}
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

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? t("creerSpecialite") : t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
