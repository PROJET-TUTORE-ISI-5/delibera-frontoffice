"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useMemo, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";

import { modifierEcole } from "../actions";
import { fuseauxHoraires } from "../libelles";
import { champsModifies, schemaModificationEcole, type ValeursModificationEcole } from "../schemas";
import type { Ecole } from "../types";

type Sortie = z.output<typeof schemaModificationEcole>;

/**
 * CU15 – « Modifier l'école » depuis sa fiche : nom, fuseau horaire et double authentification.
 * Le code et le sigle ne se modifient pas ici. Seuls les champs changés partent à l'API.
 */
export function DialogueModificationEcole({
  ecole,
  onFermer,
}: {
  ecole: Ecole;
  onFermer: () => void;
}) {
  const t = useTranslations("ecoles.ecrans");
  const [enCours, demarrer] = useTransition();
  const initiales: Sortie = {
    nom: ecole.nom,
    fuseauHoraire: ecole.fuseauHoraire,
    doubleAuthentification: ecole.doubleAuthentification,
  };
  const formulaire = useForm<ValeursModificationEcole, unknown, Sortie>({
    resolver: useResolveurZod(schemaModificationEcole),
    defaultValues: initiales,
  });
  const fuseaux = useMemo(() => {
    const tous = fuseauxHoraires();
    // Un fuseau enregistré que le navigateur ne connaît pas reste proposé.
    const liste = tous.includes(ecole.fuseauHoraire) ? tous : [ecole.fuseauHoraire, ...tous];
    return liste.map((f) => ({ value: f, label: f }));
  }, [ecole.fuseauHoraire]);

  function envoyer(valeurs: Sortie) {
    const corps = champsModifies(initiales, valeurs);
    if (Object.keys(corps).length === 0) {
      onFermer();
      return;
    }
    demarrer(async () => {
      const resultat = await modifierEcole(ecole.id, corps);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursModificationEcole, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(t("ecoleModifiee", { nom: valeurs.nom }), {
        description: t("modificationInscriteJournalAudit"),
      });
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("modifierEcole", { sigle: ecole.sigle })}</DialogTitle>
          <DialogDescription>{t("codeSigleFixes", { code: ecole.code })}</DialogDescription>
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
              name="nom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("nomEcole")}</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" autoFocus maxLength={150} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formulaire.control}
              name="fuseauHoraire"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel required>{t("fuseauHoraire")}</FormLabel>
                  <FormControl>
                    <Combobox
                      options={fuseaux}
                      value={field.value}
                      onValueChange={field.onChange}
                      searchPlaceholder={t("rechercherFuseau")}
                      aria-invalid={fieldState.invalid}
                    />
                  </FormControl>
                  <FormDescription>{t("ilAppliqueHorodatagesJournal")}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formulaire.control}
              name="doubleAuthentification"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-3 rounded-(--radius-row) border border-border-subtle p-3">
                  <div className="flex flex-col gap-0.5">
                    <FormLabel>{t("doubleAuthentification")}</FormLabel>
                    <FormDescription>{t("codeDemandeProchaine")}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
