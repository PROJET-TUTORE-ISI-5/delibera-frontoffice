"use client";

import { useTranslations } from "next-intl";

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
  const t = useTranslations("deliberation.ecrans");
  return (
    <Alert variant="danger" aria-live="assertive">
      <AlertTitle>
        Connexion perdue ·{" "}
        {enCours
          ? "nouvelle tentative en cours…"
          : t("nouvelleTentativeDans", { restant: coupure.restant })}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>{texte}</span>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onReessayer} disabled={enCours}>
            {t("reessayerMaintenant")}
          </Button>
          <Button size="sm" variant="ghost" onClick={onModifier} disabled={enCours}>
            {t("modifierSaisie")}
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  );
}
