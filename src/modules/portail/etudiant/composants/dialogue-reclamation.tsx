"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputField } from "@/components/ui/input-field";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { ROUTES } from "@/lib/routes";

import { deposerReclamation } from "../actions";
import type { AnneeEtudiant, ReclamationEtudiant } from "../types";

/** Dépôt d'une réclamation sur une année publiée, dans le délai (décision 0048). */
export function DialogueReclamation({
  annee,
  ouvert,
  onOpenChange,
}: {
  annee: AnneeEtudiant;
  ouvert: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations("portail.etudiant.reclamation");
  const router = useRouter();
  const [envoi, envoyer] = useTransition();
  const [ec, setEc] = useState("");
  const [objet, setObjet] = useState("");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<{ message: string; erreurs?: Record<string, string> }>();
  const [deposee, setDeposee] = useState<ReclamationEtudiant>();
  const resultat = annee.resultat!;

  function fermer(o: boolean) {
    onOpenChange(o);
    if (!o) {
      setEc("");
      setObjet("");
      setMotif("");
      setErreur(undefined);
      setDeposee(undefined);
    }
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(undefined);
    envoyer(async () => {
      const r = await deposerReclamation({
        situationId: resultat.situationId,
        resultatEcId: ec ? Number(ec) : undefined,
        objet,
        motif,
      });
      if (r.ok) {
        setDeposee(r.reclamation);
        router.refresh();
      } else {
        setErreur({ message: r.message, erreurs: r.erreurs });
      }
    });
  }

  return (
    <Dialog open={ouvert} onOpenChange={fermer}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("titre", { annee: annee.annee, niveau: annee.niveau })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {deposee ? (
          <>
            <Alert variant="success">
              <AlertDescription>{t("deposee", { numero: deposee.numero })}</AlertDescription>
            </Alert>
            <DialogFooter>
              <Link
                href={ROUTES.reclamationsEtudiant}
                className={buttonVariants({ variant: "secondary" })}
              >
                {t("voirSuivi")}
              </Link>
              <Button variant="primary" onClick={() => fermer(false)}>
                {t("fermer")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={soumettre} className="flex flex-col gap-4" noValidate>
            {erreur ? (
              <Alert variant="danger">
                <AlertDescription>{erreur.message}</AlertDescription>
              </Alert>
            ) : null}
            <SelectMenu
              label={t("ec")}
              allLabel={t("toutLeResultat")}
              value={ec}
              onValueChange={setEc}
              options={resultat.ecs.map((x) => ({
                value: String(x.resultatEcId),
                label: x.code,
                description: x.libelle,
              }))}
            />
            <InputField
              label={t("objet")}
              value={objet}
              maxLength={200}
              onChange={(e) => setObjet(e.target.value)}
              required
              error={erreur?.erreurs?.objet}
            />
            <Field invalid={!!erreur?.erreurs?.motif}>
              <FieldLabel htmlFor="motif-reclamation" required>
                {t("motif")}
              </FieldLabel>
              <Textarea
                id="motif-reclamation"
                rows={5}
                maxLength={2000}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                required
              />
              {erreur?.erreurs?.motif ? <FieldError>{erreur.erreurs.motif}</FieldError> : null}
            </Field>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => fermer(false)}>
                {t("annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={envoi}>
                {t("deposer")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
