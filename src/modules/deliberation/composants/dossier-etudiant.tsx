"use client";

import { ArrowUpRight, Download, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, DecisionBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CreditGauge } from "@/components/ui/credit-gauge";
import { DecisionRadioGroup } from "@/components/ui/decision-radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { formaterDateHeure } from "@/lib/format";
import { cn } from "@/lib/utils";

import { recalculer, relever, statuer } from "../actions-dossier";
import { useEnvoiRepris } from "../hooks/use-envoi-repris";
import { cheminDossier, estOuverteAuJury, libelleEtat, note } from "../libelles";
import { BandeauCoupure } from "./bandeau-coupure";
import type {
  DossierVue,
  EtatDecision,
  ResultatDossier,
  StatutDeliberation,
  UEVue,
} from "../types";

/** Conflit après une coupure : la saisie est peut-être arrivée avant que la connexion tombe. */
const CONFLIT_APRES_COUPURE =
  "La connexion est revenue, mais le dossier a changé entre-temps : votre saisie a peut-être déjà été enregistrée. Vérifiez le dossier rechargé avant de recommencer.";

/**
 * Dossier d'un étudiant (maquette 2, CU05, CU06) : situation d'une version, UE et EC, options de
 * relèvement (A6), UE prioritaires (A7), décision du jury avec motif obligatoire, relèvements et
 * versions. Seul le jury de cette délibération statue et relève, en séance ou après réouverture.
 */

type Erreur = { message: string; champ?: "motif" | "ues" | "note" };
type CibleReleve = { resultatEcId: number; ec: string; actuelle: number; cible?: number };

const CHOIX: EtatDecision[] = ["ADMIS", "SOUS_CONDITION", "AJOURNE"];

export function DossierEtudiant({
  dossier,
  statut,
  peutStatuer,
  peutRecalculer,
  fuseau,
}: {
  dossier: DossierVue;
  statut: StatutDeliberation;
  /** Membre du jury de cette délibération (DOSSIER_STATUER). */
  peutStatuer: boolean;
  /** Membre du jury ou PREDELIB_LANCER, pendant une réouverture. */
  peutRecalculer: boolean;
  fuseau: string;
}) {
  const s = dossier.situation;
  const modifiable = dossier.enVigueur && estOuverteAuJury(statut);
  const [releve, setReleve] = useState<CibleReleve>();
  const [recalcul, setRecalcul] = useState(false);
  const enVigueur = dossier.versions.find((v) => v.enVigueur);
  const maximum = dossier.ues.reduce((t, u) => t + u.credits, 0) || 60;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-6">
        {!dossier.enVigueur && enVigueur ? (
          <Alert variant="info">
            <AlertTitle>Version {s.version}, remplacée</AlertTitle>
            <AlertDescription>
              Cette version reste consultable, en lecture seule.{" "}
              <Link
                href={cheminDossier(dossier.deliberationId, enVigueur.situationId)}
                className="font-medium underline"
              >
                Voir la version en vigueur (version {enVigueur.numero})
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}
        {statut === "CLOTUREE" ? (
          <Alert variant="neutral">
            <AlertDescription>
              Délibération clôturée : le dossier est en lecture seule. Une correction passe par une
              réclamation.
            </AlertDescription>
          </Alert>
        ) : null}

        <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-fg-primary">Situation</h2>
              <p className="text-xs text-fg-tertiary">
                Version {s.version} · calculée le{" "}
                {formaterDateHeure(`${dossier.dateCalcul}Z`, fuseau)} · règle {s.regle} v
                {s.regleVersion}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={api.url(`/situations/${s.id}/releve`, { version: s.version })}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                download
              >
                <Download />
                Relevé (PDF)
              </a>
              <span className="text-xs text-fg-tertiary">Proposition</span>
              <DecisionBadge etat={s.etatPropose} />
            </div>
          </div>
          <CreditGauge value={s.creditsAnnuels} max={maximum} />
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Repere
              libelle="Crédits cumulés"
              valeur={
                s.creditsReputes > 0 ? (
                  <>
                    {s.creditsCumules}{" "}
                    <span className="text-xs font-normal text-fg-tertiary">
                      dont {s.creditsReputes} réputés acquis
                    </span>
                  </>
                ) : (
                  s.creditsCumules
                )
              }
            />
            <Repere libelle="Moyenne" valeur={note(s.moyenne)} />
            <Repere libelle="Dette" valeur={`${s.detteTotale} crédit(s)`} />
            <Repere libelle="Filière" valeur={s.filiere ?? "—"} />
          </dl>
          {s.explication ? <p className="text-sm text-fg-secondary">{s.explication}</p> : null}
          {s.incomplete ? (
            <Alert variant="warning">
              <AlertDescription>Des notes manquent : le dossier est incomplet.</AlertDescription>
            </Alert>
          ) : null}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-fg-primary">Unités d’enseignement</h2>
          {dossier.ues.map((ue) => (
            <TableauUE
              key={ue.maquetteUeId}
              ue={ue}
              onRelever={
                modifiable && peutStatuer
                  ? (ec) =>
                      setReleve({
                        resultatEcId: ec.resultatEcId,
                        ec: ec.code,
                        actuelle: ec.noteRetenue ?? 0,
                      })
                  : undefined
              }
            />
          ))}
        </section>

        {dossier.dettes.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
            <h2 className="text-base font-semibold text-fg-primary">Dettes</h2>
            <ul className="text-sm text-fg-secondary">
              {dossier.dettes.map((d) => (
                <li key={`${d.ec}-${d.anneeOrigine}`}>
                  {d.ec} · {d.credits} crédit(s) · {d.niveauOrigine} {d.anneeOrigine}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-fg-primary">Versions</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {dossier.versions.map((v) => (
                <li key={v.situationId}>
                  <Link
                    href={cheminDossier(dossier.deliberationId, v.situationId)}
                    aria-current={v.situationId === s.id ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-black/4 dark:hover:bg-white/6",
                      v.situationId === s.id && "bg-brand-blue-tint font-medium",
                    )}
                  >
                    <span>
                      Version {v.numero}
                      {v.enVigueur ? " (en vigueur)" : ""} · {v.creditsAnnuels} crédits
                    </span>
                    <DecisionBadge etat={v.etatPropose} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-fg-primary">Relèvements</h2>
            {dossier.relevements.length === 0 ? (
              <p className="text-sm text-fg-tertiary">Aucun relèvement.</p>
            ) : (
              <Timeline>
                {dossier.relevements.map((r) => (
                  <TimelineItem
                    key={`${r.ec}-${r.dateRelevement}`}
                    tone="brand"
                    title={`${r.ec} : ${note(r.ancienneValeur)} → ${note(r.nouvelleValeur)}`}
                    time={formaterDateHeure(`${r.dateRelevement}Z`, fuseau)}
                  >
                    <p className="text-xs text-fg-tertiary">
                      {r.motif}
                      {r.auteur ? ` · ${r.auteur}` : ""}
                    </p>
                  </TimelineItem>
                ))}
              </Timeline>
            )}
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        {dossier.decision ? (
          <section className="flex flex-col gap-2 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
            <h2 className="text-sm font-semibold text-fg-primary">Décision du jury</h2>
            <div className="flex items-center gap-2">
              <DecisionBadge etat={dossier.decision.etat} />
              {dossier.decision.change ? (
                <Badge variant="neutral" size="sm">
                  Change la proposition
                </Badge>
              ) : null}
            </div>
            <p className="text-sm text-fg-secondary">{dossier.decision.motif}</p>
            {dossier.decision.uesExigees.length > 0 ? (
              <p className="text-xs text-fg-tertiary">
                UE exigées : {dossier.decision.uesExigees.join(", ")}
              </p>
            ) : null}
            <p className="text-xs text-fg-tertiary">
              {dossier.decision.auteur ?? "Jury"} ·{" "}
              {formaterDateHeure(`${dossier.decision.dateDecision}Z`, fuseau)}
            </p>
          </section>
        ) : null}

        {dossier.options.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
            <h2 className="text-sm font-semibold text-fg-primary">Options de relèvement</h2>
            <p className="text-xs text-fg-tertiary">
              Calculées par Délibéra, les moins coûteuses d’abord. Le jury décide.
            </p>
            <ol className="flex flex-col gap-1.5">
              {dossier.options.map((o) => (
                <li
                  key={o.resultatEcId}
                  className="flex items-center justify-between gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm"
                >
                  <span>
                    <span className="font-medium">{o.ec}</span> : {note(o.noteActuelle)} →{" "}
                    {note(o.noteCible)}
                    <span className="block text-xs text-fg-tertiary">
                      +{note(o.pointsAjoutes)} point(s), +{o.creditsObtenus} crédit(s)
                    </span>
                  </span>
                  {modifiable && peutStatuer ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setReleve({
                          resultatEcId: o.resultatEcId,
                          ec: o.ec,
                          actuelle: o.noteActuelle,
                          cible: o.noteCible,
                        })
                      }
                    >
                      Relever
                    </Button>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ) : s.etatPropose === "A_DELIBERER" ? (
          <Alert variant="warning">
            <AlertDescription>Aucune option de relèvement pour ce dossier.</AlertDescription>
          </Alert>
        ) : null}

        {dossier.uesPrioritaires.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
            <h2 className="text-sm font-semibold text-fg-primary">UE prioritaires (rattrapage)</h2>
            <ol className="list-inside list-decimal text-sm text-fg-secondary">
              {dossier.uesPrioritaires.map((u) => (
                <li key={u.maquetteUeId}>
                  {u.ue} · {u.creditsApportes} crédit(s)
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {modifiable && peutStatuer ? (
          <FormulaireDecision key={s.id} dossier={dossier} />
        ) : dossier.enVigueur && !estOuverteAuJury(statut) && statut !== "CLOTUREE" ? (
          <Alert variant="info">
            <AlertDescription>Le jury statue une fois la séance ouverte.</AlertDescription>
          </Alert>
        ) : null}

        {statut === "ROUVERTE" && dossier.enVigueur && peutRecalculer ? (
          <Button variant="secondary" onClick={() => setRecalcul(true)}>
            <RefreshCw />
            Recalculer le dossier
          </Button>
        ) : null}
      </aside>

      {releve ? (
        <DialogueReleve dossier={dossier} cible={releve} onFermer={() => setReleve(undefined)} />
      ) : null}
      {recalcul ? <DialogueRecalcul dossier={dossier} onFermer={() => setRecalcul(false)} /> : null}
    </div>
  );
}

function Repere({ libelle, valeur }: { libelle: string; valeur: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-fg-tertiary">{libelle}</dt>
      <dd className="font-medium text-fg-primary tabular-nums">{valeur}</dd>
    </div>
  );
}

function TableauUE({
  ue,
  onRelever,
}: {
  ue: UEVue;
  onRelever?: (ec: UEVue["ecs"][number]) => void;
}) {
  return (
    <div className="overflow-hidden rounded-(--radius-card) border border-border-subtle bg-bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-black/2 px-4 py-2.5 dark:bg-white/4">
        <span className="text-sm font-medium text-fg-primary">
          {ue.code} · {ue.libelle}
        </span>
        <span className="flex items-center gap-3 text-xs text-fg-tertiary">
          moyenne {note(ue.moyenne)} · {ue.creditsAcquis}/{ue.credits} crédits
          <Badge variant={ue.valide ? "success-soft" : "warning-soft"} size="sm">
            {ue.valide ? "Validée" : "Non validée"}
          </Badge>
        </span>
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-fg-tertiary">
          <tr>
            <th className="px-4 py-1.5 text-left font-normal">EC</th>
            <th className="px-2 py-1.5 text-right font-normal">Crédits</th>
            <th className="px-2 py-1.5 text-right font-normal">Note</th>
            <th className="px-2 py-1.5 text-right font-normal">Relevée</th>
            <th className="px-2 py-1.5 text-right font-normal">Retenue</th>
            <th className="px-4 py-1.5 text-right font-normal">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {ue.ecs.map((ec) => (
            <tr key={ec.resultatEcId} className="border-t border-border-divider">
              <td className="px-4 py-1.5">
                <span className="font-medium">{ec.code}</span>{" "}
                <span className="text-fg-tertiary">{ec.libelle}</span>
                {ec.eliminatoire ? (
                  <span className="ml-2 text-xs text-status-danger">éliminatoire</span>
                ) : null}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">{ec.credits}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{note(ec.noteEC)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{note(ec.noteRelevee)}</td>
              <td
                className={cn(
                  "px-2 py-1.5 text-right font-medium tabular-nums",
                  ec.valide ? "text-status-success" : "text-status-danger",
                )}
              >
                {note(ec.noteRetenue)}
              </td>
              <td className="px-4 py-1.5 text-right">
                {!ec.valide && onRelever ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRelever(ec)}
                    aria-label={`Relever la note de ${ec.code}`}
                  >
                    <ArrowUpRight />
                    Relever
                  </Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormulaireDecision({ dossier }: { dossier: DossierVue }) {
  const router = useRouter();
  const s = dossier.situation;
  const [etat, setEtat] = useState<EtatDecision>();
  const [ues, setUes] = useState<number[]>([]);
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<Erreur>();
  /** Recrée les boutons radio après une décision : sans valeur, Radix garde le dernier choix. */
  const [enregistrees, setEnregistrees] = useState(0);
  const {
    envoyer: envoyerRepris,
    enCours,
    coupure,
    reessayer,
    abandonner,
  } = useEnvoiRepris<ResultatDossier<DossierVue>>((resultat, apresCoupure) => {
    if (!resultat.ok) {
      const conflit = resultat.code === "MODIFICATION_CONCURRENTE";
      setErreur(conflit && apresCoupure ? { message: CONFLIT_APRES_COUPURE } : resultat);
      // Conflit : le dossier est rechargé, la saisie reste en place.
      if (conflit) router.refresh();
      return;
    }
    toast.success("Décision enregistrée", {
      description: libelleEtat(resultat.valeur.situation.etatRetenu),
    });
    setEtat(undefined);
    setUes([]);
    setMotif("");
    setEnregistrees((n) => n + 1);
    router.refresh();
  });
  // Le jury choisit ADMIS, AJOURNE ou SOUS_CONDITION, ou confirme la proposition (décision 0021
  // de l'API) ; jamais de présélection.
  const confirmable = s.etatPropose !== "A_DELIBERER" && !CHOIX.includes(s.etatPropose);
  const etats = confirmable ? [s.etatPropose, ...CHOIX] : CHOIX;
  const rang = new Map(dossier.uesPrioritaires.map((u) => [u.maquetteUeId, u.rang]));
  const nonValidees = dossier.ues
    .filter((u) => !u.valide)
    .sort((a, b) => (rang.get(a.maquetteUeId) ?? 99) - (rang.get(b.maquetteUeId) ?? 99));

  function envoyer() {
    if (!etat) return;
    if (etat === "SOUS_CONDITION" && ues.length === 0) {
      setErreur({ message: "Choisissez au moins une UE exigée.", champ: "ues" });
      return;
    }
    if (!motif.trim()) {
      setErreur({ message: "Le motif est obligatoire.", champ: "motif" });
      return;
    }
    setErreur(undefined);
    const donnees = {
      etat,
      motif,
      maquetteUeIds: etat === "SOUS_CONDITION" ? ues : [],
      verrou: s.verrou,
    };
    envoyerRepris(() => statuer(s.propositionId, donnees));
  }

  return (
    <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-card)">
      <h2 className="text-sm font-semibold text-fg-primary">
        {dossier.decision ? "Modifier la décision" : "Statuer"}
      </h2>
      {coupure ? (
        <BandeauCoupure
          coupure={coupure}
          enCours={enCours}
          texte="Votre décision n’est pas encore envoyée. Elle reste saisie ici : ne fermez pas le dossier. Elle partira dès le retour de la connexion."
          onReessayer={reessayer}
          onModifier={abandonner}
        />
      ) : null}
      <fieldset disabled={coupure !== undefined} className="flex flex-col gap-4">
        <DecisionRadioGroup
          key={enregistrees}
          states={etats}
          value={etat}
          onValueChange={(v) => {
            setEtat(v);
            setErreur(undefined);
          }}
          suffix={{
            SOUS_CONDITION: "(UE exigées)",
            ...(confirmable ? { [s.etatPropose]: "(confirmer la proposition)" } : {}),
          }}
        />
        {etat === "SOUS_CONDITION" ? (
          <Field invalid={erreur?.champ === "ues"}>
            <FieldLabel required>UE exigées</FieldLabel>
            <div className="flex flex-col gap-1.5">
              {nonValidees.map((u) => (
                <Label key={u.maquetteUeId} className="flex items-center gap-2 font-normal">
                  <Checkbox
                    checked={ues.includes(u.maquetteUeId)}
                    onCheckedChange={(c) =>
                      setUes((l) =>
                        c ? [...l, u.maquetteUeId] : l.filter((x) => x !== u.maquetteUeId),
                      )
                    }
                  />
                  {u.code} · {u.libelle}
                  {rang.has(u.maquetteUeId) ? (
                    <span className="text-xs text-fg-tertiary">
                      prioritaire n° {rang.get(u.maquetteUeId)}
                    </span>
                  ) : null}
                </Label>
              ))}
            </div>
            {erreur?.champ === "ues" ? <FieldError>{erreur.message}</FieldError> : null}
          </Field>
        ) : null}
        <Field invalid={erreur?.champ === "motif"}>
          <FieldLabel htmlFor="motif-decision" required>
            Motif
          </FieldLabel>
          <Textarea
            id="motif-decision"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={3}
            placeholder="Ex. assiduité et progression au second semestre"
          />
          {erreur?.champ === "motif" ? (
            <FieldError>{erreur.message}</FieldError>
          ) : (
            <FieldDescription>Journalisé avec la proposition et la décision.</FieldDescription>
          )}
        </Field>
      </fieldset>
      {erreur && !erreur.champ ? (
        <Alert variant="danger">
          <AlertDescription>{erreur.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        variant="primary"
        onClick={envoyer}
        disabled={!etat || coupure !== undefined}
        loading={enCours && !coupure}
      >
        Enregistrer la décision
      </Button>
    </section>
  );
}

function DialogueReleve({
  dossier,
  cible,
  onFermer,
}: {
  dossier: DossierVue;
  cible: CibleReleve;
  onFermer: () => void;
}) {
  const router = useRouter();
  const [valeur, setValeur] = useState(cible.cible !== undefined ? note(cible.cible) : "");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<Erreur>();
  const {
    envoyer: envoyerRepris,
    enCours,
    coupure,
    reessayer,
    abandonner,
  } = useEnvoiRepris<ResultatDossier<DossierVue>>((resultat, apresCoupure) => {
    if (!resultat.ok) {
      const conflit = resultat.code === "MODIFICATION_CONCURRENTE";
      setErreur(conflit && apresCoupure ? { message: CONFLIT_APRES_COUPURE } : resultat);
      if (conflit) router.refresh();
      return;
    }
    const nouvelle = resultat.valeur.situation;
    toast.success("Note relevée", {
      description: `Version ${nouvelle.version} : ${libelleEtat(nouvelle.etatPropose)}.`,
    });
    onFermer();
    router.replace(cheminDossier(dossier.deliberationId, nouvelle.id));
  });

  function envoyer() {
    const nouvelleNote = Number(valeur.replace(",", "."));
    if (
      !valeur.trim() ||
      !Number.isFinite(nouvelleNote) ||
      nouvelleNote <= cible.actuelle ||
      nouvelleNote > 20
    ) {
      setErreur({
        message: `Une note supérieure à ${note(cible.actuelle)}, au plus 20.`,
        champ: "note",
      });
      return;
    }
    if (!motif.trim()) {
      setErreur({ message: "Le motif est obligatoire.", champ: "motif" });
      return;
    }
    setErreur(undefined);
    const donnees = { nouvelleNote, motif, verrou: dossier.situation.verrou };
    envoyerRepris(() => relever(cible.resultatEcId, donnees));
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !coupure && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Relever la note de {cible.ec}</DialogTitle>
          <DialogDescription>
            Note actuelle : {note(cible.actuelle)}. La note d’origine ne change pas : le dossier est
            recalculé dans une nouvelle version, la version actuelle reste consultable.
          </DialogDescription>
        </DialogHeader>
        {coupure ? (
          <BandeauCoupure
            coupure={coupure}
            enCours={enCours}
            texte="Le relèvement n’est pas encore envoyé. Il reste saisi ici : ne fermez pas cette fenêtre. Il partira dès le retour de la connexion."
            onReessayer={reessayer}
            onModifier={abandonner}
          />
        ) : null}
        <fieldset disabled={coupure !== undefined} className="flex flex-col gap-4">
          <Field invalid={erreur?.champ === "note"}>
            <FieldLabel htmlFor="nouvelle-note" required>
              Nouvelle note sur 20
            </FieldLabel>
            <Input
              id="nouvelle-note"
              inputMode="decimal"
              value={valeur}
              onChange={(e) => setValeur(e.target.value)}
              placeholder="10,00"
            />
            {erreur?.champ === "note" ? <FieldError>{erreur.message}</FieldError> : null}
          </Field>
          <Field invalid={erreur?.champ === "motif"}>
            <FieldLabel htmlFor="motif-releve" required>
              Motif
            </FieldLabel>
            <Textarea
              id="motif-releve"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={3}
            />
            {erreur?.champ === "motif" ? <FieldError>{erreur.message}</FieldError> : null}
          </Field>
        </fieldset>
        {erreur && !erreur.champ ? (
          <Alert variant="danger">
            <AlertDescription>{erreur.message}</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="secondary" onClick={onFermer} disabled={coupure !== undefined}>
            Annuler
          </Button>
          <Button
            variant="primary"
            onClick={envoyer}
            loading={enCours && !coupure}
            disabled={coupure !== undefined}
          >
            Relever
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogueRecalcul({ dossier, onFermer }: { dossier: DossierVue; onFermer: () => void }) {
  const router = useRouter();
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<Erreur>();
  const [enCours, demarrer] = useTransition();

  function envoyer() {
    if (!motif.trim()) {
      setErreur({ message: "Le motif est obligatoire.", champ: "motif" });
      return;
    }
    demarrer(async () => {
      const resultat = await recalculer(dossier.situation.id, {
        motif,
        verrou: dossier.situation.verrou,
      });
      if (!resultat.ok) {
        setErreur(resultat);
        if (resultat.code === "MODIFICATION_CONCURRENTE") router.refresh();
        return;
      }
      toast.success("Dossier recalculé", {
        description: `Nouvelle version ${resultat.valeur.situation.version}.`,
      });
      onFermer();
      router.replace(cheminDossier(dossier.deliberationId, resultat.valeur.situation.id));
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Recalculer le dossier</DialogTitle>
          <DialogDescription>
            Après l’import d’une note corrigée : nouvelle version avec les notes actuelles et la
            règle figée. Le jury statue ensuite sur la nouvelle proposition.
          </DialogDescription>
        </DialogHeader>
        <Field invalid={!!erreur}>
          <FieldLabel htmlFor="motif-recalcul" required>
            Motif
          </FieldLabel>
          <Textarea
            id="motif-recalcul"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={3}
          />
          {erreur ? <FieldError>{erreur.message}</FieldError> : null}
        </Field>
        <DialogFooter>
          <Button variant="secondary" onClick={onFermer}>
            Annuler
          </Button>
          <Button variant="primary" onClick={envoyer} loading={enCours}>
            Recalculer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
