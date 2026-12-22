"use client";

import { Gavel, Send } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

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
import { formaterDate, formaterDateHeure } from "@/lib/format";

import { chargerSynthese, publierResultats, validerDeliberation } from "../actions-cloture";
import { cheminDossier, cheminReclamations, estOuverteAuJury, libelleEtat } from "../libelles";
import type { ProcesVerbalVue } from "@/modules/documents/types";

import { aujourdhuiDans, dateCourte, etatDelai, texteDelai } from "../reperes";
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
  const lien = lienReclamations ? (
    <>
      {" "}
      <Link href={cheminReclamations(d.id)} className="font-medium underline">
        Voir les réclamations
      </Link>
    </>
  ) : null;
  if (d.statut === "ROUVERTE") {
    return (
      <Alert variant="warning">
        <AlertTitle>
          {d.reouverture
            ? `Délibération rouverte sur la réclamation ${d.reouverture.numero}`
            : "Délibération rouverte sur réclamation"}
        </AlertTitle>
        <AlertDescription>
          {d.reouverture ? <ReouvertureDetail reouverture={d.reouverture} fuseau={fuseau} /> : null}
          Le jury corrige les dossiers concernés (décision, relèvement ou recalcul), puis le
          président valide et clôture de nouveau ; les résultats seront à publier à nouveau.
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
        <AlertTitle>Résultats publiés le {formaterDate(d.datePublication, fuseau)}</AlertTitle>
        <AlertDescription className="flex flex-col gap-1">
          {delai ? (
            <span>
              {delai.ouvert
                ? `Fin du délai de réclamation : ${dateCourte(delai.fin)}${
                    delai.jours !== null ? ` (${delai.jours} jours)` : ""
                  }. Toute correction passe par une réclamation et une réouverture autorisée par le président.`
                : `${texteDelai(delai)}.`}
              {lien}
            </span>
          ) : (
            <span>
              Le délai de réclamation est ouvert. Toute correction passe par une réclamation et une
              réouverture autorisée par le président.
              {lien}
            </span>
          )}
          {pvSigne?.dateSignature ? (
            <span>
              PV version {pvSigne.version} signé le{" "}
              {formaterDateHeure(`${pvSigne.dateSignature}Z`, fuseau)}
              {pvSigne.signePar ? ` par ${pvSigne.signePar}` : ""}.
            </span>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="info">
      <AlertTitle>
        Délibération clôturée
        {d.dateCloture ? ` le ${formaterDateHeure(`${d.dateCloture}Z`, fuseau)}` : ""}
      </AlertTitle>
      <AlertDescription>
        Les décisions sont figées. Les résultats ne sont pas encore publiés.
        {pvSigne?.dateSignature ? (
          <>
            {" "}
            PV version {pvSigne.version} signé le{" "}
            {formaterDateHeure(`${pvSigne.dateSignature}Z`, fuseau)}
            {pvSigne.signePar ? ` par ${pvSigne.signePar}` : ""}.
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
  return (
    <span className="block">
      Rouverte le {formaterDateHeure(`${r.dateReouverture}Z`, fuseau)} pour {r.matricule} · {r.nom}{" "}
      {r.prenom}
      {r.motif ? ` : ${r.motif}` : ""}.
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
      else toast.error("Synthèse indisponible", { description: resultat.message });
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
      toast.success("Délibération clôturée", {
        description: `${resultat.valeur.acquisEnregistres} acquis enregistrés.`,
      });
      onTermine();
    });
  }

  function publier() {
    demarrerPublication(async () => {
      const resultat = await publierResultats(d.id);
      if (!resultat.ok) {
        toast.error("Publication refusée", { description: resultat.message });
        return;
      }
      toast.success("Résultats publiés", {
        description: "Le délai de réclamation est ouvert.",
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
          Valider et clôturer
        </Button>
      ) : null}
      {peutPublier && d.statut === "CLOTUREE" && !d.datePublication ? (
        <ConfirmButton
          variant="primary"
          title={`Publier les résultats de ${d.niveauCode} ?`}
          description="Les étudiants pourront consulter leur résultat et déposer une réclamation pendant le délai fixé par les paramètres de délibération. La publication est définitive."
          confirmLabel="Publier les résultats"
          onConfirm={publier}
          loading={publication}
        >
          <Send />
          Publier les résultats
        </ConfirmButton>
      ) : null}

      <Dialog open={!!synthese} onOpenChange={(o) => !o && setSynthese(undefined)}>
        <DialogContent className="sm:max-w-lg">
          {synthese && !synthese.validable ? (
            <>
              <DialogHeader>
                <DialogTitle>La délibération ne peut pas être clôturée</DialogTitle>
                <DialogDescription>
                  {synthese.enAttente.length > 0
                    ? `${synthese.enAttente.length} dossier(s) à délibérer n’ont pas encore de décision du jury. `
                    : ""}
                  {synthese.sansSituation.length > 0
                    ? `${synthese.sansSituation.length} inscrit(s) n’ont pas de situation : relancez la pré-délibération ou vérifiez les règles. `
                    : ""}
                  Tous doivent être traités avant la clôture.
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
                        Statuer
                      </Link>
                    ) : (
                      <span className="text-xs text-fg-tertiary">Sans situation</span>
                    )}
                  </li>
                ))}
              </ul>
              {enAttente.length > 5 ? (
                <p className="text-xs text-fg-tertiary">… et {enAttente.length - 5} autre(s).</p>
              ) : null}
              <DialogFooter>
                <Button variant="secondary" onClick={() => setSynthese(undefined)}>
                  Fermer
                </Button>
                {synthese.enAttente.length > 0 ? (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setSynthese(undefined);
                      onVoirEnAttente();
                    }}
                  >
                    Voir les {synthese.enAttente.length} dossier(s)
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : synthese ? (
            <>
              <DialogHeader>
                <DialogTitle>Valider et clôturer la délibération ?</DialogTitle>
                <DialogDescription>
                  {d.niveauCode} · {d.anneeCode} · les {synthese.situations} dossier(s) ont un
                  résultat.
                </DialogDescription>
              </DialogHeader>
              <section className="flex flex-col gap-1 text-sm">
                <h3 className="font-semibold text-fg-primary">Synthèse</h3>
                <dl className="flex flex-col divide-y divide-border-divider">
                  {ETATS_DECISION.filter((e) => (synthese.parResultat[e] ?? 0) > 0).map((e) => (
                    <Ligne key={e} libelle={libelleEtat(e)} valeur={synthese.parResultat[e]} />
                  ))}
                  <Ligne libelle="Décisions du jury" valeur={synthese.decisionsJury} />
                  <Ligne libelle="Relèvements de note" valeur={synthese.relevements} />
                </dl>
              </section>
              <section className="flex flex-col gap-1 text-sm">
                <h3 className="font-semibold text-fg-primary">À la clôture</h3>
                <ul className="flex flex-col gap-1.5 text-fg-secondary">
                  <li>
                    <span className="font-medium text-fg-primary">Décisions figées</span> : toute
                    modification exigera une réouverture autorisée par le président.
                  </li>
                  <li>
                    <span className="font-medium text-fg-primary">Acquis enregistrés</span> : les EC
                    validés deviennent des acquis pour les années suivantes.
                  </li>
                  <li>
                    <span className="font-medium text-fg-primary">Propositions sans décision</span>{" "}
                    : elles valent décision du jury.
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
                  Annuler
                </Button>
                <Button variant="primary" onClick={valider} loading={validation}>
                  <Gavel />
                  Valider et clôturer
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
