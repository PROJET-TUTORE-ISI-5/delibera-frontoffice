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
  const [enCours, demarrer] = useTransition();
  const creation = !specialite;
  const formulaire = useForm<ValeursSpecialite, unknown, Sortie>({
    resolver: zodResolver(schemaSpecialite),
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
          ? `Spécialité « ${valeurs.libelle} » créée`
          : `Spécialité « ${valeurs.libelle} » enregistrée`,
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
          <DialogTitle>{creation ? "Nouvelle spécialité" : "Modifier la spécialité"}</DialogTitle>
          <DialogDescription>
            Une spécialité précise une filière (ISI : Génie logiciel, Science des données).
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
              name="filiereId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Filière</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={!creation}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir la filière" />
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
                    <FormDescription>La filière d’une spécialité ne change pas.</FormDescription>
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
                    <FormLabel required>Code</FormLabel>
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
                    <FormLabel required>Libellé</FormLabel>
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
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? "Créer la spécialité" : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
