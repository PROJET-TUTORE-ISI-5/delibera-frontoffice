"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

import { creerDeliberation } from "../actions";
import { cheminDeliberation } from "../libelles";

type Option = { id: number; libelle: string };

/**
 * Création (CU04) : une délibération par année ouverte et par niveau (décision 0019 de l'API).
 * Paramètres et règles se figent au premier lancement de la pré-délibération, sur le tableau de
 * bord.
 */
export function FormulaireCreation({
  annees,
  niveaux,
  existantes,
}: {
  /** Années ouvertes. */
  annees: Option[];
  niveaux: Option[];
  /** Couples « anneeId-niveauId » déjà pris, pour prévenir avant l'envoi. */
  existantes: string[];
}) {
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const [anneeId, setAnneeId] = useState<number | undefined>(annees[0]?.id);
  const [niveauId, setNiveauId] = useState<number | undefined>();
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();
  const dejaPrise = anneeId !== undefined && existantes.includes(`${anneeId}-${niveauId}`);

  function creer() {
    if (!anneeId || !niveauId) return;
    setErreur(undefined);
    demarrer(async () => {
      const resultat = await creerDeliberation(anneeId, niveauId);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(t("deliberationCreee"), {
        description: t("lancezPreDeliberationCalculer"),
      });
      router.push(cheminDeliberation(resultat.valeur.id));
    });
  }

  if (annees.length === 0) {
    return (
      <Alert variant="warning">
        <AlertDescription>{t("aucuneAnneeAcademiqueOuverte")}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-5 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
      <Field>
        <FieldLabel required>{t("anneeAcademique")}</FieldLabel>
        <Select
          value={anneeId ? String(anneeId) : undefined}
          onValueChange={(v) => setAnneeId(Number(v))}
        >
          <SelectTrigger aria-label={t("anneeAcademique")}>
            <SelectValue placeholder={t("choisirAnnee")} />
          </SelectTrigger>
          <SelectContent>
            {annees.map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>
                {a.libelle}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>{t("seulesAnneesOuvertesProposees")}</FieldDescription>
      </Field>
      <Field invalid={dejaPrise}>
        <FieldLabel required>{t("niveau")}</FieldLabel>
        <Select
          value={niveauId ? String(niveauId) : undefined}
          onValueChange={(v) => setNiveauId(Number(v))}
        >
          <SelectTrigger aria-label={t("niveau")}>
            <SelectValue placeholder={t("choisirNiveau")} />
          </SelectTrigger>
          <SelectContent>
            {niveaux.map((n) => (
              <SelectItem key={n.id} value={String(n.id)}>
                {n.libelle}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>
          {dejaPrise ? t("deliberationExisteDejaAnnee") : t("seuleDeliberationAnneeNiveau")}
        </FieldDescription>
      </Field>
      {erreur ? (
        <Alert variant="danger">
          <AlertDescription>{erreur}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex justify-end">
        <Button onClick={creer} disabled={!anneeId || !niveauId || dejaPrise} loading={enCours}>
          {t("creerDeliberation")}
        </Button>
      </div>
    </div>
  );
}
