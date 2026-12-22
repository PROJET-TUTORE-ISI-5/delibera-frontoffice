"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import type { Coupure } from "../hooks/use-envoi-repris";

/** Bandeau « Connexion perdue » d'une saisie en attente d'envoi (maquette « États »). */
export function BandeauCoupure({
  coupure,
  enCours,
  texte,
  onReessayer,
  onModifier,
}: {
  coupure: Coupure;
  enCours: boolean;
  /** Ce qui attend, par exemple « Votre décision n’est pas encore envoyée. Elle reste saisie ici… ». */
  texte: string;
  onReessayer: () => void;
  onModifier: () => void;
}) {
  return (
    <Alert variant="danger" aria-live="assertive">
      <AlertTitle>
        Connexion perdue ·{" "}
        {enCours ? "nouvelle tentative en cours…" : `nouvelle tentative dans ${coupure.restant} s`}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>{texte}</span>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onReessayer} disabled={enCours}>
            Réessayer maintenant
          </Button>
          <Button size="sm" variant="ghost" onClick={onModifier} disabled={enCours}>
            Modifier la saisie
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  );
}
