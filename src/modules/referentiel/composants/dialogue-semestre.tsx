"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

import { ajouterSemestre } from "../actions";
import { schemaSemestre, type ValeursSemestre } from "../schemas";
import type { AnneeVue } from "../types";

type Sortie = z.output<typeof schemaSemestre>;

/**
 * CU01 – « Ajouter un semestre » à une année en préparation ou ouverte. Un semestre ne se modifie
 * ni ne se supprime : le dialogue le rappelle.
 */
export function DialogueSemestre({
  annee,
  rangPropose,
  onFermer,
}: {
  annee: AnneeVue;
  /** Rang suivant le dernier semestre de l'année. */
  rangPropose: number;
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursSemestre, unknown, Sortie>({
    resolver: zodResolver(schemaSemestre),
    defaultValues: { libelle: `Semestre ${rangPropose}`, rang: String(rangPropose) },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await ajouterSemestre(annee.id, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursSemestre, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(`« ${valeurs.libelle} » ajouté à ${annee.code}`);
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajouter un semestre</DialogTitle>
          <DialogDescription>
            Année {annee.code}. Un semestre ne se modifie ni ne se supprime après l’ajout.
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

            <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
              <FormField
                control={formulaire.control}
                name="libelle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Libellé</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" autoFocus maxLength={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={formulaire.control}
                name="rang"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Rang</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" autoComplete="off" maxLength={2} {...field} />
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
