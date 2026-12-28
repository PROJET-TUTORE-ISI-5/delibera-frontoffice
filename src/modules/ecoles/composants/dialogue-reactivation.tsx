"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";

import { reactiverEcole } from "../actions";
import type { Ecole } from "../types";

/** CU15 – « Réactiver l'école » : confirmation simple (liste et fiche de la console). */
export function DialogueReactivation({
  ecole,
  onFermer,
}: {
  ecole: Pick<Ecole, "id" | "nom" | "sigle">;
  onFermer: () => void;
}) {
  const t = useTranslations("ecoles.ecrans");
  const [enCours, demarrer] = useTransition();

  function reactiver() {
    demarrer(async () => {
      const resultat = await reactiverEcole(ecole.id);
      if (resultat.ok) {
        toast.success(t("ecoleReactivee", { nom: ecole.nom }), {
          description: t("sesComptesPeuventNouveau"),
        });
        onFermer();
      } else {
        toast.error(resultat.message);
      }
    });
  }

  return (
    <AlertDialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("reactiverEcole2", { sigle: ecole.sigle })}</AlertDialogTitle>
          <AlertDialogDescription>{t("sesComptesPourrontNouveau")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enCours}>{t("annuler")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={enCours}
            onClick={(e) => {
              e.preventDefault();
              reactiver();
            }}
          >
            {t("reactiverEcole")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
