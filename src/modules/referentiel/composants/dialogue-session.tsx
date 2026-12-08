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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { depuisIso, versIso } from "@/modules/securite/utilisateurs/dates";

import { ajouterSession } from "../actions";
import { TYPE_SESSION } from "../libelles";
import { schemaSession, type ValeursSession } from "../schemas";
import { TYPES_SESSION, type AnneeVue, type TypeSession } from "../types";

type Sortie = z.output<typeof schemaSession>;

/**
 * CU01 – « Ajouter une session d'évaluation » : une session normale et une de rattrapage au plus
 * par année (SESSION_DEJA_DEFINIE), ni modifiables, ni supprimables.
 */
export function DialogueSession({
  annee,
  typesDefinis,
  onFermer,
}: {
  annee: AnneeVue;
  /** Types déjà présents dans l'année : ils ne sont plus proposés. */
  typesDefinis: readonly TypeSession[];
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const typesLibres = TYPES_SESSION.filter((t) => !typesDefinis.includes(t));
  const formulaire = useForm<ValeursSession, unknown, Sortie>({
    resolver: zodResolver(schemaSession),
    defaultValues: { type: typesLibres[0], dateDebut: "", dateFin: "" },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await ajouterSession(annee.id, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursSession, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(`${TYPE_SESSION[valeurs.type]} ajoutée à ${annee.code}`);
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajouter une session d’évaluation</DialogTitle>
          <DialogDescription>
            Année {annee.code}. Une session ne se modifie ni ne se supprime après l’ajout.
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
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Type</FormLabel>
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir le type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {typesLibres.map((t) => (
                        <SelectItem key={t} value={t}>
                          {TYPE_SESSION[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                Ajouter
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
