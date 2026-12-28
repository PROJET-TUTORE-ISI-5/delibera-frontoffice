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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";

import { suspendreEcole } from "../actions";
import { schemaSuspension, type ValeursSuspension } from "../schemas";
import type { Ecole } from "../types";

type Sortie = z.output<typeof schemaSuspension>;

/**
 * CU15 – « Suspendre l'école » : rappelle la conséquence et exige un motif, inscrit au journal
 * d'audit. Reste ouverte pendant l'envoi.
 */
export function DialogueSuspension({ ecole, onFermer }: { ecole: Ecole; onFermer: () => void }) {
  const t = useTranslations("ecoles.ecrans");
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursSuspension, unknown, Sortie>({
    resolver: useResolveurZod(schemaSuspension),
    defaultValues: { motif: "" },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await suspendreEcole(ecole.id, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursSuspension, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(t("ecoleSuspendue", { nom: ecole.nom }), {
        description: t("sesComptesPeuventPlus"),
      });
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("suspendreEcole2", { sigle: ecole.sigle })}</DialogTitle>
          <DialogDescription>{t("suspensionDetail")}</DialogDescription>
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
              name="motif"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("motif")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} maxLength={500} autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="destructive" loading={enCours}>
                {t("suspendreEcole")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
