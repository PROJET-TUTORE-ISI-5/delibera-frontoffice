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
import { toast } from "@/components/ui/toast";

import { dupliquerRole } from "../actions";
import { schemaCopie, type ValeursCopie } from "../schemas";
import type { RoleResponse } from "../types";

type Sortie = z.output<typeof schemaCopie>;

/** Valeurs proposées : « AUDITEUR_COPIE », « Copie de Auditeur » (coupées aux longueurs de l'API). */
export function valeursCopie(role: Pick<RoleResponse, "code" | "libelle">): ValeursCopie {
  return {
    code: `${role.code}_COPIE`.slice(0, 40),
    libelle: `Copie de ${role.libelle}`.slice(0, 100),
  };
}

/**
 * CU16 – « Dupliquer » un rôle (prédéfini ou de l'école) : l'API demande le code et le libellé de
 * la copie, qui reprend les permissions de l'original. Monté seulement quand il est ouvert.
 */
export function DialogueCopie({
  role,
  onFermer,
  onCopie,
}: {
  role: RoleResponse;
  onFermer: () => void;
  onCopie: (id: number) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursCopie, unknown, Sortie>({
    resolver: zodResolver(schemaCopie),
    defaultValues: valeursCopie(role),
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await dupliquerRole(role.id, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          if (champ === "code" || champ === "libelle") formulaire.setError(champ, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(`Rôle « ${valeurs.libelle} » créé`, {
        description: `Copie de « ${role.libelle} » : ajustez ses permissions.`,
      });
      if (resultat.id !== undefined) onCopie(resultat.id);
      else onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dupliquer « {role.libelle} »</DialogTitle>
          <DialogDescription>
            La copie reprend ses {role.permissions.length} permission
            {role.permissions.length > 1 ? "s" : ""} et reste modifiable.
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
                      maxLength={40}
                      {...field}
                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                    />
                  </FormControl>
                  <FormDescription>
                    Unique parmi les rôles de l’école et les rôles prédéfinis ; il ne change plus.
                  </FormDescription>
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
                    <Input autoComplete="off" maxLength={100} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                Créer la copie
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
