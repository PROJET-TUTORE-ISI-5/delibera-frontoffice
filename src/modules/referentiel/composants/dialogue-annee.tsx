"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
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
import { depuisIso, versIso } from "@/modules/securite/utilisateurs/dates";

import { creerAnnee } from "../actions";
import { schemaAnnee, type ValeursAnnee } from "../schemas";

type Sortie = z.output<typeof schemaAnnee>;

/**
 * CU01 – « Nouvelle année ». L'API crée l'année en préparation ; son code et ses dates ne changent
 * plus ensuite (pas de modification d'une année).
 */
export function DialogueAnnee({
  onFermer,
  onEnregistre,
}: {
  onFermer: () => void;
  onEnregistre: (id: number) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursAnnee, unknown, Sortie>({
    resolver: zodResolver(schemaAnnee),
    defaultValues: { code: "", dateDebut: "", dateFin: "" },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await creerAnnee(valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursAnnee, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(`Année ${valeurs.code} créée`, {
        description: "Ajoutez ses semestres et ses sessions, puis ouvrez-la.",
      });
      if (resultat.id !== undefined) onEnregistre(resultat.id);
      else onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nouvelle année académique</DialogTitle>
          <DialogDescription>
            L’année est créée en préparation. Son code et ses dates ne pourront plus être modifiés.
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
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Code</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      autoFocus
                      maxLength={20}
                      placeholder="2026-2027"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Unique dans l’école ; il sert de clé aux imports.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                control={formulaire.control}
                name="dateDebut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Début</FormLabel>
                    <FormControl>
                      <DateField
                        value={depuisIso(field.value)}
                        onValueChange={(d) => field.onChange(versIso(d))}
                        onBlur={field.onBlur}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={formulaire.control}
                name="dateFin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Fin</FormLabel>
                    <FormControl>
                      <DateField
                        value={depuisIso(field.value)}
                        onValueChange={(d) => field.onChange(versIso(d))}
                        onBlur={field.onBlur}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                Créer l’année
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
