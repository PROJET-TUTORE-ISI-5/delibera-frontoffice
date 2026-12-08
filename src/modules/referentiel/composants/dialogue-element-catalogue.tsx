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

import { enregistrerElementCatalogue } from "../actions";
import { schemaCodeLibelle, type ValeursCodeLibelle } from "../schemas";
import type { Catalogue, ElementCatalogueVue } from "../types";

type Sortie = z.output<typeof schemaCodeLibelle>;

const TEXTES: Record<
  Catalogue,
  { nouveau: string; modifier: string; description: string; cree: string; enregistre: string }
> = {
  ues: {
    nouveau: "Nouvelle UE",
    modifier: "Modifier l’UE",
    description:
      "Unité d’enseignement du catalogue de l’école, programmée ensuite dans les maquettes.",
    cree: "créée",
    enregistre: "enregistrée",
  },
  ecs: {
    nouveau: "Nouvel EC",
    modifier: "Modifier l’EC",
    description: "Élément constitutif du catalogue de l’école, rattaché aux UE dans les maquettes.",
    cree: "créé",
    enregistre: "enregistré",
  },
};

/** CU01 – UE et EC du catalogue : un code unique dans l'école et un libellé. */
export function DialogueElementCatalogue({
  catalogue,
  element,
  onFermer,
}: {
  catalogue: Catalogue;
  /** Absent pour une création. */
  element?: ElementCatalogueVue;
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const creation = !element;
  const textes = TEXTES[catalogue];
  const formulaire = useForm<ValeursCodeLibelle, unknown, Sortie>({
    resolver: zodResolver(schemaCodeLibelle),
    defaultValues: { code: element?.code ?? "", libelle: element?.libelle ?? "" },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerElementCatalogue(catalogue, element?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursCodeLibelle, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(`${valeurs.code} ${creation ? textes.cree : textes.enregistre}`);
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{creation ? textes.nouveau : textes.modifier}</DialogTitle>
          <DialogDescription>{textes.description}</DialogDescription>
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

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? "Créer" : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
