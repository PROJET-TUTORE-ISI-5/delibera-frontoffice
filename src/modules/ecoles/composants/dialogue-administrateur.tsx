"use client";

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
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useResolveurZod } from "@/i18n/resolveur-zod";

import { inviterAdministrateur, remplacerAdministrateur } from "../actions";
import { schemaAdministrateur, type ValeursAdministrateur } from "../schemas";
import type { Administrateur, Ecole } from "../types";

type Sortie = z.output<typeof schemaAdministrateur>;

/**
 * Décision 0045 – « Inviter un administrateur » ou « Remplacer l'administrateur » (en attente
 * seulement) : prénom, nom et adresse. L'API décide : adresse libre (lien d'activation) ou compte
 * d'une autre école (invitation). Reste ouverte pendant l'envoi.
 */
export function DialogueAdministrateur({
  ecole,
  remplace,
  onFermer,
}: {
  ecole: Ecole;
  /** Administrateur en attente à remplacer ; absent pour en inviter un de plus. */
  remplace?: Administrateur;
  onFermer: () => void;
}) {
  const t = useTranslations("ecoles.ecrans");
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursAdministrateur, unknown, Sortie>({
    resolver: useResolveurZod(schemaAdministrateur),
    defaultValues: {
      prenom: remplace?.prenom ?? "",
      nom: remplace?.nom ?? "",
      email: remplace?.email ?? "",
    },
  });

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = remplace
        ? await remplacerAdministrateur(ecole.id, remplace.id, valeurs)
        : await inviterAdministrateur(ecole.id, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursAdministrateur, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      if (remplace) {
        toast.success(t("administrateurRemplace", { email: valeurs.email }), {
          description: t("lienAncienSansEffet"),
        });
      } else {
        toast.success(t("administrateurInvite", { email: valeurs.email }));
      }
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {remplace ? t("remplacerAdministrateur") : t("inviterAdministrateur")}
          </DialogTitle>
          <DialogDescription>
            {remplace ? t("remplacerAdministrateurDetail") : t("inviterAdministrateurDetail")}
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
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={formulaire.control}
                name="prenom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t("prenom")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" maxLength={100} autoFocus {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={formulaire.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t("nom")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" maxLength={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={formulaire.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("adresseEMail")}</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="off" maxLength={254} {...field} />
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
                {remplace ? t("remplacer") : t("inviter")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
