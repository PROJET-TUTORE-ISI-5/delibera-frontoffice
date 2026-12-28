"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";
import { traduireEntree, useTexte } from "@/i18n/texte";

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
    nouveau: "referentiel.ecrans.textesCatalogue.ues.nouveau",
    modifier: "referentiel.ecrans.textesCatalogue.ues.modifier",
    description: "referentiel.ecrans.textesCatalogue.ues.description",
    cree: "referentiel.ecrans.textesCatalogue.ues.cree",
    enregistre: "referentiel.ecrans.textesCatalogue.ues.enregistre",
  },
  ecs: {
    nouveau: "referentiel.ecrans.textesCatalogue.ecs.nouveau",
    modifier: "referentiel.ecrans.textesCatalogue.ecs.modifier",
    description: "referentiel.ecrans.textesCatalogue.ecs.description",
    cree: "referentiel.ecrans.textesCatalogue.ecs.cree",
    enregistre: "referentiel.ecrans.textesCatalogue.ecs.enregistre",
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
  const texte = useTexte();
  const t = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const creation = !element;
  const textes = traduireEntree(texte, TEXTES[catalogue]);
  const formulaire = useForm<ValeursCodeLibelle, unknown, Sortie>({
    resolver: useResolveurZod(schemaCodeLibelle),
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
                  <FormLabel required>{t("code")}</FormLabel>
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
                {creation ? t("creer") : t("enregistrer")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
