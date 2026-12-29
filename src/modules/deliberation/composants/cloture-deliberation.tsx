"use client";

import { Gavel, Send } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte, useTraducteurLibre } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";

import { chargerSynthese, publierResultats, validerDeliberation } from "../actions-cloture";
import { cheminDossier, cheminReclamations, estOuverteAuJury, libelleEtat } from "../libelles";
import type { ProcesVerbalVue } from "@/modules/documents/types";

import { aujourdhuiDans, dateCourte, etatDelai, texteDelai } from "../reperes";
import { ComparaisonAnneePrecedente } from "./comparaison-annee-precedente";
import {
  ETATS_DECISION,
  type DeliberationVue,
  type ReouvertureVue,
  type SyntheseDeliberation,
} from "../types";

/**
 * Validation, clôture et publication (CU08, maquettes « Clôture » et « Publication ») : le
 * président valide quand tous les dossiers à délibérer ont une décision ; PV_GENERER publie
 * ensuite les résultats, ce qui ouvre le délai de réclamation.
 */

/** Bandeau d'état après la clôture. */
export function BandeauCloture({
  deliberation: d,
  fuseau,
  lienReclamations = false,
  pvSigne,
}: {
  deliberation: DeliberationVue;
  fuseau: string;
  /** Accès aux réclamations (gestionnaire ou président) : lien vers leur écran. */
  lienReclamations?: boolean;
  /** Dernière version signée du PV (route des PV, décision 0033 de l'API). */
  pvSigne?: ProcesVerbalVue;
}) {
  const tl = useTraducteurLibre();
  const { formaterDate, formaterDateHeure } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const lien = lienReclamations ? (
    <>
      {" "}
      <Link href={cheminReclamations(d.id)} className="font-medium underline">
        {t("voirReclamations")}
      </Link>
    </>
  ) : null;
  if (d.statut === "ROUVERTE") {
    return (
      <Alert variant="warning">
        <AlertTitle>
          {d.reouverture
            ? t("deliberationRouverteReclamation", { numero: d.reouverture.numero })
            : t("deliberationRouverteReclamation2")}
        </AlertTitle>
        <AlertDescription>
          {d.reouverture ? <ReouvertureDetail reouverture={d.reouverture} fuseau={fuseau} /> : null}
          {t("rouvertureCorrection")}
          {lien}
        </AlertDescription>
      </Alert>
    );
  }
  if (d.statut !== "CLOTUREE") return null;
  if (d.datePublication) {
    const delai = etatDelai(d, aujourdhuiDans(fuseau));
    return (
      <Alert variant="success">
        <AlertTitle>
          {t("resultatsPublies", { date: formaterDate(d.datePublication, fuseau) })}
        </AlertTitle>
        <AlertDescription className="flex flex-col gap-1">
          {delai ? (
            <span>
              {delai.ouvert
                ? t("finDelai", {
                    date: dateCourte(delai.fin),
                    jours: delai.jours === null ? "aucun" : String(delai.jours),
                  })
                : `${texteDelai(tl, delai)}.`}
              {lien}
            </span>
          ) : (
            <span>
              {t("delaiReclamationOuvertToute")}
              {lien}
            </span>
          )}
          {pvSigne?.dateSignature ? (
            <span>
              {t("pvSigne", {
                version: pvSigne.version,
                date: formaterDateHeure(`${pvSigne.dateSignature}Z`, fuseau),
                par: pvSigne.signePar ?? "aucun",
              })}
            </span>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="info">
      <AlertTitle>
        {t("deliberationCloturee")}
        {d.dateCloture
          ? t("clotureeLe", { date: formaterDateHeure(`${d.dateCloture}Z`, fuseau) })
          : ""}
      </AlertTitle>
      <AlertDescription>
        {t("decisionsFigeesResultatsEncore")}
        {pvSigne?.dateSignature ? (
          <>
            {" "}
            {t("pvSigne", {
              version: pvSigne.version,
              date: formaterDateHeure(`${pvSigne.dateSignature}Z`, fuseau),
              par: pvSigne.signePar ?? "aucun",
            })}
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

/**
 * Réclamation à l'origine d'une réouverture. L'API ne limite pas la réouverture à ce dossier :
 * le texte ne le prétend pas (décision 0033).
 */
export function ReouvertureDetail({
  reouverture: r,
  fuseau,
}: {
  reouverture: ReouvertureVue;
  fuseau: string;
}) {
  const { formaterDateHeure } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  return (
    <span className="block">
      {t("rouverteLe", {
        date: formaterDateHeure(`${r.dateReouverture}Z`, fuseau),
        matricule: r.matricule,
        nom: `${r.nom} ${r.prenom}`,
        motif: r.motif || "aucun",
      })}
    </span>
  );
}

/** Boutons du pied de page : valider et clôturer, puis publier. */
export function ActionsCloture({
  deliberation: d,
  peutValider,
  peutPublier,
  onTermine,
  onVoirEnAttente,
}: {
  deliberation: DeliberationVue;
  /** Président du jury (DELIB_VALIDER). */
  peutValider: boolean;
  /** PV_GENERER. */
  peutPublier: boolean;
  onTermine: () => void;
  /** Filtre le tableau de bord sur les dossiers à délibérer. */
  onVoirEnAttente: () => void;
}) {
  const texte = useTexte();
  const t = useTranslations("deliberation.ecrans");
  const [synthese, setSynthese] = useState<SyntheseDeliberation>();
  const [erreur, setErreur] = useState<string>();
  const [chargement, demarrerChargement] = useTransition();
  const [validation, demarrerValidation] = useTransition();
  const [publication, demarrerPublication] = useTransition();

  function ouvrir() {
    setErreur(undefined);
    demarrerChargement(async () => {
      const resultat = await chargerSynthese(d.id);
      if (resultat.ok) setSynthese(resultat.valeur);
      else toast.error(t("syntheseIndisponible"), { description: resultat.message });
    });
  }

  function valider() {
    demarrerValidation(async () => {
      const resultat = await validerDeliberation(d.id);
      if (!resultat.ok) {
        setErreur(resultat.message);
        // Un dossier a pu repasser en attente entre-temps : la synthèse est relue.
        if (resultat.code === "DOSSIERS_EN_ATTENTE") {
          const relue = await chargerSynthese(d.id);
          if (relue.ok) setSynthese(relue.valeur);
        }
        return;
      }
      setSynthese(undefined);
      toast.success(t("deliberationCloturee"), {
        description: t("acquisEnregistresN", {
          acquisEnregistres: resultat.valeur.acquisEnregistres,
        }),
      });
      onTermine();
    });
  }

  function publier() {
    demarrerPublication(async () => {
      const resultat = await publierResultats(d.id);
      if (!resultat.ok) {
        toast.error(t("publicationRefusee"), { description: resultat.message });
        return;
      }
      toast.success(t("resultatsPublies2"), {
        description: t("delaiReclamationOuvert"),
      });
      onTermine();
    });
  }

  const enAttente = synthese ? [...synthese.enAttente, ...synthese.sansSituation] : [];

  return (
    <>
      {peutValider && estOuverteAuJury(d.statut) ? (
        <Button variant="primary" onClick={ouvrir} loading={chargement}>
          <Gavel />
          {t("validerCloturer")}
        </Button>
      ) : null}
      {peutPublier && d.statut === "CLOTUREE" && !d.datePublication ? (
        <ConfirmButton
          variant="primary"
          title={t("publierResultatsDe", { niveauCode: d.niveauCode })}
          description={t("etudiantsPourrontConsulterLeur")}
          confirmLabel={t("publierResultats")}
          onConfirm={publier}
          loading={publication}
        >
          <Send />
          {t("publierResultats")}
        </ConfirmButton>
      ) : null}

      <Dialog open={!!synthese} onOpenChange={(o) => !o && setSynthese(undefined)}>
        <DialogContent className="sm:max-w-lg">
          {synthese && !synthese.validable ? (
            <>
              <DialogHeader>
                <DialogTitle>{t("deliberationPeutEtreCloturee")}</DialogTitle>
                <DialogDescription>
                  {synthese.enAttente.length > 0
                    ? t("dossierDelibererOntEncore", { length: synthese.enAttente.length })
                    : ""}
                  {synthese.sansSituation.length > 0
                    ? t("inscritOntSituationRelancez", { length: synthese.sansSituation.length })
                    : ""}
                  {t("tousTraitesAvantCloture")}
                </DialogDescription>
              </DialogHeader>
              <ul className="flex flex-col divide-y divide-border-divider text-sm">
                {enAttente.slice(0, 5).map((e) => (
                  <li
                    key={e.inscriptionAnnuelleId}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span>
                      <span className="font-medium text-fg-primary">
                        {e.nom} {e.prenom}
                      </span>{" "}
                      <span className="text-fg-tertiary">· {e.matricule}</span>
                    </span>
                    {e.situationId ? (
                      <Link
                        href={cheminDossier(d.id, e.situationId)}
                        className="text-brand-blue hover:underline"
                      >
                        {t("statuer")}
                      </Link>
                    ) : (
                      <span className="text-xs text-fg-tertiary">{t("sansSituation")}</span>
                    )}
                  </li>
                ))}
              </ul>
              {enAttente.length > 5 ? (
                <p className="text-xs text-fg-tertiary">
                  {t("autre", { length: enAttente.length - 5 })}
                </p>
              ) : null}
              <DialogFooter>
                <Button variant="secondary" onClick={() => setSynthese(undefined)}>
                  {t("fermer")}
                </Button>
                {synthese.enAttente.length > 0 ? (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setSynthese(undefined);
                      onVoirEnAttente();
                    }}
                  >
                    {t("voirDossiers", { n: synthese.enAttente.length })}
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : synthese ? (
            <>
              <DialogHeader>
                <DialogTitle>{t("validerCloturerDeliberation")}</DialogTitle>
                <DialogDescription>
                  {t("dossiersOntResultat", {
                    niveau: d.niveauCode,
                    annee: d.anneeCode,
                    n: synthese.situations,
                  })}
                </DialogDescription>
              </DialogHeader>
              <section className="flex flex-col gap-1 text-sm">
                <h3 className="font-semibold text-fg-primary">{t("synthese")}</h3>
                <dl className="flex flex-col divide-y divide-border-divider">
                  {ETATS_DECISION.filter((e) => (synthese.parResultat[e] ?? 0) > 0).map((e) => (
                    <Ligne
                      key={e}
                      libelle={texte(libelleEtat(e))}
                      valeur={synthese.parResultat[e]}
                    />
                  ))}
                  <Ligne libelle={t("decisionsJury")} valeur={synthese.decisionsJury} />
                  <Ligne libelle={t("relevementsNote")} valeur={synthese.relevements} />
                </dl>
              </section>
              <ComparaisonAnneePrecedente synthese={synthese} />
              <section className="flex flex-col gap-1 text-sm">
                <h3 className="font-semibold text-fg-primary">{t("cloture")}</h3>
                <ul className="flex flex-col gap-1.5 text-fg-secondary">
                  <li>
                    <span className="font-medium text-fg-primary">{t("decisionsFigees")}</span>
                    {t("decisionsFigeesDetail")}
                  </li>
                  <li>
                    <span className="font-medium text-fg-primary">{t("acquisEnregistres")}</span>
                    {t("acquisDetail")}
                  </li>
                  <li>
                    <span className="font-medium text-fg-primary">
                      {t("propositionsSansDecision")}
                    </span>
                    {t("sansDecisionDetail")}
                  </li>
                </ul>
              </section>
              {erreur ? (
                <Alert variant="danger">
                  <AlertDescription>{erreur}</AlertDescription>
                </Alert>
              ) : null}
              <DialogFooter>
                <Button variant="secondary" onClick={() => setSynthese(undefined)}>
                  {t("annuler")}
                </Button>
                <Button variant="primary" onClick={valider} loading={validation}>
                  <Gavel />
                  {t("validerCloturer")}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Ligne({ libelle, valeur }: { libelle: string; valeur: number | undefined }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <dt className="text-fg-secondary">{libelle}</dt>
      <dd className="font-medium text-fg-primary tabular-nums">{valeur ?? 0}</dd>
    </div>
  );
}
