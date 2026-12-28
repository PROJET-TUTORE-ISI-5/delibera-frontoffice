"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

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
      toast.success(`École « ${ecole.nom} » suspendue`, {
        description: "Ses comptes ne peuvent plus se connecter. Ses données sont conservées.",
      });
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Suspendre l’école {ecole.sigle} ?</DialogTitle>
          <DialogDescription>
            Ses comptes ne pourront plus se connecter et leurs sessions ouvertes seront fermées
            aussitôt. Ses données sont conservées ; vous pourrez la réactiver.
          </DialogDescription>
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
                  <FormLabel required>Motif</FormLabel>
                  <FormControl>
                    <Textarea rows={3} maxLength={500} autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="destructive" loading={enCours}>
                Suspendre l’école
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
