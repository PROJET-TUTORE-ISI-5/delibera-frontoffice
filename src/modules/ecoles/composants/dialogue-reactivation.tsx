"use client";

import { useTransition } from "react";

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
  const [enCours, demarrer] = useTransition();

  function reactiver() {
    demarrer(async () => {
      const resultat = await reactiverEcole(ecole.id);
      if (resultat.ok) {
        toast.success(`École « ${ecole.nom} » réactivée`, {
          description: "Ses comptes peuvent de nouveau se connecter.",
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
          <AlertDialogTitle>Réactiver l’école {ecole.sigle} ?</AlertDialogTitle>
          <AlertDialogDescription>
            Ses comptes pourront de nouveau se connecter. L’action est inscrite au journal d’audit.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enCours}>Annuler</AlertDialogCancel>
          <AlertDialogAction
            disabled={enCours}
            onClick={(e) => {
              e.preventDefault();
              reactiver();
            }}
          >
            Réactiver l’école
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
