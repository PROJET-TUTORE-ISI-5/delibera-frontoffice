"use client";

import { useState, useTransition } from "react";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

import { confirmerEnLot } from "../actions-dossier";

/**
 * Décision en lot (BF12, décision 0019 de l'API) : confirme les propositions choisies avec un
 * motif commun. Jamais un dossier à délibérer, ni un dossier déjà décidé. Tout ou rien.
 */
export function ConfirmationLot({
  deliberationId,
  propositionIds,
  onTermine,
}: {
  deliberationId: number;
  propositionIds: number[];
  onTermine: (decisions: number) => void;
}) {
  const t = useTranslations("deliberation.ecrans");
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<{ message: string; champ?: string }>();
  const [enCours, demarrer] = useTransition();

  function envoyer() {
    if (!motif.trim()) {
      setErreur({ message: t("motifCommunObligatoire"), champ: "motif" });
      return;
    }
    demarrer(async () => {
      const resultat = await confirmerEnLot(deliberationId, propositionIds, motif);
      if (!resultat.ok) {
        setErreur(resultat);
        return;
      }
      setOuvert(false);
      setMotif("");
      setErreur(undefined);
      onTermine(resultat.valeur);
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        disabled={propositionIds.length === 0}
        onClick={() => setOuvert(true)}
      >
        Confirmer {propositionIds.length} proposition(s)
      </Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("confirmerProposition", { length: propositionIds.length })}
            </DialogTitle>
            <DialogDescription>{t("juryConfirmeCesPropositions")}</DialogDescription>
          </DialogHeader>
          <Field invalid={erreur?.champ === "motif"}>
            <FieldLabel htmlFor="motif-lot" required>
              {t("motifCommun")}
            </FieldLabel>
            <Textarea
              id="motif-lot"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={3}
              placeholder={t("exPropositionsConformesReglement")}
            />
            {erreur?.champ === "motif" ? <FieldError>{erreur.message}</FieldError> : null}
          </Field>
          {erreur && erreur.champ !== "motif" ? (
            <Alert variant="danger">
              <AlertDescription>{erreur.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOuvert(false)}>
              {t("annuler")}
            </Button>
            <Button variant="primary" onClick={envoyer} loading={enCours}>
              {t("confirmer")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
