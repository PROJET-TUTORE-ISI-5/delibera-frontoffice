"use client";

import type { ReactNode } from "react";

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

/**
 * Confirmation d'une action sensible sur un compte (maquettes « désactiver un compte »,
 * « réinitialiser la double authentification ») : rappelle la conséquence, reste ouverte pendant
 * l'envoi.
 */
export function Confirmation({
  titre,
  description,
  libelleAction,
  enCours,
  onConfirmer,
  onAnnuler,
}: {
  titre: ReactNode;
  description: ReactNode;
  libelleAction: string;
  enCours: boolean;
  onConfirmer: () => void;
  onAnnuler: () => void;
}) {
  return (
    <AlertDialog open onOpenChange={(ouvert) => !ouvert && !enCours && onAnnuler()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titre}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enCours}>Annuler</AlertDialogCancel>
          <AlertDialogAction
            destructive
            disabled={enCours}
            onClick={(e) => {
              // La boîte se ferme une fois l'action terminée, pas au clic.
              e.preventDefault();
              onConfirmer();
            }}
          >
            {libelleAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
