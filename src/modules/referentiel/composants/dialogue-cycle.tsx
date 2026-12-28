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
import { toast } from "@/components/ui/toast";

import { enregistrerCycle } from "../actions";
import { schemaCycle, type ValeursCycle } from "../schemas";
import type { Cycle } from "../types";

type Sortie = z.output<typeof schemaCycle>;

/**
 * CU01 – « Nouveau cycle » et « Modifier le cycle ». Monté seulement quand il est ouvert : chaque
 * ouverture repart des valeurs du cycle.
 */
export function DialogueCycle({
  cycle,
  onFermer,
  onEnregistre,
}: {
  /** Absent pour une création. */
  cycle?: Cycle;
  onFermer: () => void;
  onEnregistre: (id: number) => void;
}) {
  const t = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursCycle, unknown, Sortie>({
    resolver: useResolveurZod(schemaCycle),
    defaultValues: { code: cycle?.code ?? "", libelle: cycle?.libelle ?? "" },
  });
  const creation = !cycle;

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerCycle(cycle?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursCycle, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation
          ? t("cycleCree", { libelle: valeurs.libelle })
          : t("cycleEnregistre", { libelle: valeurs.libelle }),
        { description: creation ? t("ajoutezMaintenantSesNiveaux") : undefined },
      );
      onEnregistre(resultat.id ?? cycle!.id);
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{creation ? t("nouveauCycle") : t("modifierCycle")}</DialogTitle>
          <DialogDescription>{t("cycleRegroupeNiveauxLicence")}</DialogDescription>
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
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("code")}</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" autoFocus maxLength={20} {...field} />
                  </FormControl>
                  <FormDescription>{t("codeUniqueFichiers")}</FormDescription>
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

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? t("creerCycle") : t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
