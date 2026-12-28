"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte, useTraducteurLibre } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { type DataGridColumn, DataGrid } from "@/components/ui/data-grid";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { FilterSearch } from "@/components/ui/filter";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import {
  autoriserReouverture,
  chargerEcsContestables,
  cloturerReclamation,
  demanderReouverture,
  enregistrerReclamation,
} from "../actions-reclamations";
import { cheminDeliberation, cheminDossier } from "../libelles";
import { aujourdhuiDans, dateCourte, etatDelai, texteDelai } from "../reperes";
import type {
  DeliberationVue,
  ECContestable,
  ReclamationVue,
  SituationVue,
  StatutReclamation,
} from "../types";
import { ReouvertureDetail } from "./cloture-deliberation";

/**
 * Réclamations d'une délibération (CU14, maquettes « Réclamations – liste », « Réouverture ») :
 * le gestionnaire enregistre, demande la réouverture puis clôt ; le président autorise la
 * réouverture. L'API vérifie le délai et les droits ; l'écran n'offre que les actions permises.
 */

const STATUTS: Record<StatutReclamation, { libelle: string; variant: BadgeProps["variant"] }> = {
  RECUE: { libelle: "deliberation.ecrans.statutsReclamation.RECUE", variant: "neutral" },
  EN_INSTRUCTION: {
    libelle: "deliberation.ecrans.statutsReclamation.EN_INSTRUCTION",
    variant: "blue",
  },
  ACCEPTEE: { libelle: "deliberation.ecrans.statutsReclamation.ACCEPTEE", variant: "success-soft" },
  REJETEE: { libelle: "deliberation.ecrans.statutsReclamation.REJETEE", variant: "danger-soft" },
  HORS_DELAI: {
    libelle: "deliberation.ecrans.statutsReclamation.HORS_DELAI",
    variant: "warning-soft",
  },
};
const CLOSES: StatutReclamation[] = ["ACCEPTEE", "REJETEE", "HORS_DELAI"];
const estClose = (r: ReclamationVue) => CLOSES.includes(r.statut);

type Vue = "toutes" | "a-instruire" | "closes";

export function EcranReclamations({
  deliberation: d,
  reclamations,
  situations,
  peutTraiter,
  peutAutoriser,
  fuseau,
}: {
  deliberation: DeliberationVue;
  reclamations: ReclamationVue[];
  situations: SituationVue[];
  /** RECLAMATION_TRAITER : enregistrer, demander la réouverture, clore. */
  peutTraiter: boolean;
  /** Président du jury (REOUVERTURE_AUTORISER) : autoriser la réouverture. */
  peutAutoriser: boolean;
  fuseau: string;
}) {
  const traduire = useTexte();
  const { formaterDate } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const [vue, setVue] = useState<Vue>("toutes");
  const [recherche, setRecherche] = useState("");
  const [ouverte, setOuverte] = useState<number>();
  const [nouvelle, setNouvelle] = useState(false);

  const visibles = useMemo(() => {
    const texte = recherche.trim().toLowerCase();
    return reclamations.filter(
      (r) =>
        (vue === "toutes" || (vue === "closes") === estClose(r)) &&
        (!texte ||
          r.numero.toLowerCase().includes(texte) ||
          r.matricule.toLowerCase().includes(texte) ||
          `${r.nom} ${r.prenom}`.toLowerCase().includes(texte)),
    );
  }, [reclamations, vue, recherche]);
  const compte = (statuts: StatutReclamation[]) =>
    reclamations.filter((r) => statuts.includes(r.statut)).length;
  const aInstruire = reclamations.filter((r) => !estClose(r)).length;
  const demandeEnAttente = reclamations.find(
    (r) => r.statut === "EN_INSTRUCTION" && !r.dateReouverture,
  );
  const selection = reclamations.find((r) => r.id === ouverte);

  const colonnes: DataGridColumn<ReclamationVue>[] = [
    { id: "numero", header: t("numero"), accessor: (r) => r.numero, sortable: true },
    {
      id: "etudiant",
      header: t("etudiant"),
      accessor: (r) => `${r.nom} ${r.prenom}`,
      cell: (r) => (
        <span>
          <span className="font-medium">
            {r.nom} {r.prenom}
          </span>{" "}
          <span className="text-fg-tertiary">· {r.matricule}</span>
        </span>
      ),
    },
    {
      id: "objet",
      header: t("objet"),
      accessor: (r) => r.objet,
      cell: (r) => (
        <span className="line-clamp-1">
          {r.objet}
          {r.ec ? <span className="text-fg-tertiary"> · {r.ec}</span> : null}
        </span>
      ),
    },
    {
      id: "depot",
      header: t("deposee"),
      accessor: (r) => r.dateDepot,
      cell: (r) => formaterDate(r.dateDepot, fuseau),
      sortable: true,
    },
    {
      id: "statut",
      header: t("statut"),
      accessor: (r) => r.statut,
      cell: (r) => (
        <Badge variant={STATUTS[r.statut].variant} size="sm">
          {traduire(STATUTS[r.statut].libelle)}
        </Badge>
      ),
    },
    {
      id: "issue",
      header: t("issue"),
      accessor: (r) => r.issue ?? "",
      cell: (r) => <span className="line-clamp-1 text-fg-secondary">{r.issue ?? "—"}</span>,
    },
    {
      id: "action",
      // Nom accessible de la colonne (WCAG 4.1.2) ; pas de tri sur une colonne d'action.
      header: <span className="sr-only">{t("action")}</span>,
      sortable: false,
      accessor: (r) => r.id,
      cell: (r) => (
        <span className="font-medium text-brand-blue">
          {estClose(r) ? t("voir") : t("instruireAction")}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BandeauDelai deliberation={d} fuseau={fuseau} />
      {demandeEnAttente && peutAutoriser && d.statut === "CLOTUREE" ? (
        <Alert variant="warning">
          <AlertTitle>{t("reouvertureDemandee")}</AlertTitle>
          <AlertDescription>
            {t("demandeReouverture", {
              auteur: demandeEnAttente.demandeePar ?? t("gestionnaire"),
              numero: demandeEnAttente.numero,
            })}{" "}
            <button
              type="button"
              className="font-medium underline"
              onClick={() => setOuverte(demandeEnAttente.id)}
            >
              {t("instruireDemande")}
            </button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard value={compte(["RECUE"])} label={t("recues")} tone="neutral" />
        <StatCard value={compte(["EN_INSTRUCTION"])} label={t("instruction")} tone="brand" />
        <StatCard value={compte(["ACCEPTEE"])} label={t("acceptees")} tone="success" />
        <StatCard
          value={compte(["REJETEE", "HORS_DELAI"])}
          label={t("rejetees")}
          tone="danger"
          hint={
            compte(["HORS_DELAI"]) > 0
              ? t("dontHorsDelai", { n: compte(["HORS_DELAI"]) })
              : undefined
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={t("reclamationsAffichees")}
          value={vue}
          onValueChange={(v) => v && setVue(v as Vue)}
        >
          <ToggleGroupItem value="toutes">
            {t("toutesN", { length: reclamations.length })}
          </ToggleGroupItem>
          <ToggleGroupItem value="a-instruire">{t("instruire", { aInstruire })}</ToggleGroupItem>
          <ToggleGroupItem value="closes">
            Closes ({reclamations.length - aInstruire})
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="flex flex-wrap gap-2">
          <FilterSearch
            value={recherche}
            onValueChange={setRecherche}
            placeholder={t("numeroMatriculeOuNom")}
          />
          {peutTraiter && d.datePublication ? (
            <Button variant="primary" onClick={() => setNouvelle(true)}>
              <Plus />
              {t("enregistrerReclamation")}
            </Button>
          ) : null}
        </div>
      </div>

      <DataGrid<ReclamationVue>
        data={visibles}
        columns={colonnes}
        getRowId={(r) => String(r.id)}
        onRowClick={(r) => setOuverte(r.id)}
        pageSize={50}
        emptyTitle={t("aucuneReclamation")}
        emptyDescription={
          d.datePublication ? t("aucuneReclamationCorrespondCes") : t("reclamationsSeDeposentApres")
        }
      />

      {selection ? (
        <FicheReclamation
          key={`${selection.id}-${selection.verrou}`}
          reclamation={selection}
          deliberation={d}
          situationId={
            situations.find((s) => s.inscriptionAnnuelleId === selection.inscriptionAnnuelleId)?.id
          }
          peutTraiter={peutTraiter}
          peutAutoriser={peutAutoriser}
          fuseau={fuseau}
          onFermer={() => setOuverte(undefined)}
        />
      ) : null}
      {nouvelle ? (
        <DialogueNouvelleReclamation
          deliberation={d}
          situations={situations}
          onFermer={() => setNouvelle(false)}
        />
      ) : null}
    </div>
  );
}

function BandeauDelai({
  deliberation: d,
  fuseau,
}: {
  deliberation: DeliberationVue;
  fuseau: string;
}) {
  const tl = useTraducteurLibre();
  const { formaterDate } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  if (d.statut === "ROUVERTE") {
    return (
      <Alert variant="warning">
        <AlertTitle>
          {d.reouverture
            ? t("deliberationRouverteReclamation", { numero: d.reouverture.numero })
            : t("deliberationRouverte")}
        </AlertTitle>
        <AlertDescription>
          {d.reouverture ? <ReouvertureDetail reouverture={d.reouverture} fuseau={fuseau} /> : null}
          {t("rouverteReclamationDetail")}
        </AlertDescription>
      </Alert>
    );
  }
  if (!d.datePublication) {
    return (
      <Alert variant="neutral">
        <AlertDescription>{t("resultatsNonPubliesReclamations")}</AlertDescription>
      </Alert>
    );
  }
  const delai = etatDelai(d, aujourdhuiDans(fuseau));
  return (
    <Alert variant={delai && !delai.ouvert ? "neutral" : "info"}>
      <AlertTitle>
        {t("resultatsPublies", { date: formaterDate(d.datePublication, fuseau) })}
        {delai ? ` · ${texteDelai(tl, delai)}` : ""}
      </AlertTitle>
      <AlertDescription>
        {delai
          ? t("dernierJourDepot", {
              date: dateCourte(delai.fin),
              jours: delai.jours === null ? "aucun" : String(delai.jours),
            })
          : t("delaiReclamationPartDate")}
      </AlertDescription>
    </Alert>
  );
}

type Action = "demande" | "autorisation" | "cloture";

function FicheReclamation({
  reclamation: r,
  deliberation: d,
  situationId,
  peutTraiter,
  peutAutoriser,
  fuseau,
  onFermer,
}: {
  reclamation: ReclamationVue;
  deliberation: DeliberationVue;
  situationId: number | undefined;
  peutTraiter: boolean;
  peutAutoriser: boolean;
  fuseau: string;
  onFermer: () => void;
}) {
  const traduire = useTexte();
  const { formaterDate, formaterDateHeure } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const [action, setAction] = useState<Action>();
  const [texte, setTexte] = useState("");
  const [issue, setIssue] = useState<"ACCEPTEE" | "REJETEE">("REJETEE");
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  const close = estClose(r);
  // Acceptée seulement après une réouverture postérieure au dépôt, suivie d'une nouvelle
  // clôture (décision 0023 de l'API) ; l'API le vérifie aussi.
  const corrigee =
    !!r.dateReouverture &&
    d.statut === "CLOTUREE" &&
    !!d.dateCloture &&
    d.dateCloture > r.dateReouverture;
  const actions: { id: Action; libelle: string }[] = [
    ...(peutTraiter && r.statut === "RECUE" && d.statut === "CLOTUREE"
      ? [{ id: "demande" as const, libelle: t("demanderReouverture") }]
      : []),
    ...(peutAutoriser &&
    r.statut === "EN_INSTRUCTION" &&
    !r.dateReouverture &&
    d.statut === "CLOTUREE"
      ? [{ id: "autorisation" as const, libelle: t("autoriserReouverture") }]
      : []),
    ...(peutTraiter && !close ? [{ id: "cloture" as const, libelle: t("cloreReclamation") }] : []),
  ];

  function choisir(a: Action) {
    setAction(a);
    setTexte("");
    setErreur(undefined);
    setIssue(a === "cloture" && corrigee ? "ACCEPTEE" : "REJETEE");
  }

  function envoyer() {
    if (!action) return;
    if (!texte.trim()) {
      setErreur(action === "cloture" ? t("issueObligatoire") : t("motifObligatoire"));
      return;
    }
    demarrer(async () => {
      const resultat =
        action === "demande"
          ? await demanderReouverture(r.id, texte)
          : action === "autorisation"
            ? await autoriserReouverture(d.id, r.id, texte)
            : await cloturerReclamation(r.id, issue, texte);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(
        action === "demande"
          ? t("reouvertureDemandee")
          : action === "autorisation"
            ? t("deliberationRouverte")
            : t("reclamationClose"),
        {
          description:
            action === "demande"
              ? t("presidentJuryDoitAutoriser")
              : action === "autorisation"
                ? t("juryPeutCorrigerDossiers")
                : t("issueNumero", {
                    numero: r.numero,
                    statut: traduire(STATUTS[issue].libelle).toLowerCase(),
                  }),
        },
      );
      setAction(undefined);
      router.refresh();
    });
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onFermer()}>
      <SheetContent className="sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {r.numero}
            <Badge variant={STATUTS[r.statut].variant} size="sm">
              {traduire(STATUTS[r.statut].libelle)}
            </Badge>
          </SheetTitle>
          <SheetDescription>
            {r.nom} {r.prenom} · {r.matricule}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="flex flex-col gap-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-fg-tertiary">{t("contestation")}</dt>
            <dd>{r.ec ? `EC ${r.ec}` : t("decisionJury")}</dd>
            <dt className="text-fg-tertiary">{t("objet")}</dt>
            <dd>{r.objet}</dd>
            <dt className="text-fg-tertiary">{t("motif")}</dt>
            <dd className="whitespace-pre-line">{r.motif}</dd>
            {r.issue ? (
              <>
                <dt className="text-fg-tertiary">{t("issue")}</dt>
                <dd>{r.issue}</dd>
              </>
            ) : null}
          </dl>
          {situationId ? (
            <Link
              href={cheminDossier(d.id, situationId)}
              className="text-sm font-medium text-brand-blue hover:underline"
            >
              {t("ouvrirDossierEtudiant")}
            </Link>
          ) : null}
          <Timeline>
            <TimelineItem
              tone="neutral"
              title={t("reclamationEnregistree")}
              time={formaterDate(r.dateDepot, fuseau)}
            >
              {r.enregistreePar ? (
                <p className="text-xs text-fg-tertiary">par {r.enregistreePar}</p>
              ) : null}
            </TimelineItem>
            {r.dateDemande ? (
              <TimelineItem
                tone="brand"
                title={t("reouvertureDemandee")}
                time={formaterDateHeure(`${r.dateDemande}Z`, fuseau)}
              >
                <p className="text-xs text-fg-tertiary">
                  {r.motifDemande}
                  {r.demandeePar ? ` · ${r.demandeePar}` : ""}
                </p>
              </TimelineItem>
            ) : null}
            {r.dateReouverture ? (
              <TimelineItem
                tone="warning"
                title={t("reouvertureAutorisee")}
                time={formaterDateHeure(`${r.dateReouverture}Z`, fuseau)}
              >
                <p className="text-xs text-fg-tertiary">
                  {r.motifReouverture}
                  {r.autoriseePar ? ` · ${r.autoriseePar}` : ""}
                </p>
              </TimelineItem>
            ) : null}
            {r.dateCloture ? (
              <TimelineItem
                tone={r.statut === "ACCEPTEE" ? "success" : "danger"}
                title={t("closeStatut", {
                  statut: traduire(STATUTS[r.statut].libelle).toLowerCase(),
                })}
                time={formaterDateHeure(`${r.dateCloture}Z`, fuseau)}
              />
            ) : null}
          </Timeline>

          {r.dateReouverture && !close && d.statut === "ROUVERTE" ? (
            <Alert variant="warning">
              <AlertDescription>
                {t("rouverteCorrigez")}{" "}
                <Link href={cheminDeliberation(d.id)} className="font-medium underline">
                  {t("tableauBord")}
                </Link>
              </AlertDescription>
            </Alert>
          ) : null}

          {action ? (
            <section className="flex flex-col gap-3 rounded-md border border-border-subtle p-4">
              <h3 className="text-sm font-semibold">
                {actions.find((a) => a.id === action)?.libelle}
              </h3>
              {action === "autorisation" ? (
                <Alert variant="warning">
                  <AlertDescription>{t("deliberationPasseraStatutRouverte")}</AlertDescription>
                </Alert>
              ) : null}
              {action === "cloture" ? (
                <ToggleGroup
                  type="single"
                  variant="outline"
                  aria-label={t("issueReclamation")}
                  value={issue}
                  onValueChange={(v) => v && setIssue(v as "ACCEPTEE" | "REJETEE")}
                >
                  <ToggleGroupItem value="ACCEPTEE" disabled={!corrigee}>
                    {t("acceptee")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="REJETEE">{t("rejetee")}</ToggleGroupItem>
                </ToggleGroup>
              ) : null}
              {action === "cloture" && !corrigee ? (
                <p className="text-xs text-fg-tertiary">{t("accepteeSeulementApresReouverture")}</p>
              ) : null}
              <Field invalid={!!erreur}>
                <FieldLabel htmlFor="texte-action" required>
                  {action === "cloture" ? t("issue") : t("motif")}
                </FieldLabel>
                <Textarea
                  id="texte-action"
                  value={texte}
                  onChange={(e) => setTexte(e.target.value)}
                  rows={3}
                />
                {erreur ? <FieldError>{erreur}</FieldError> : null}
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setAction(undefined)}>
                  {t("annuler")}
                </Button>
                <Button
                  variant={action === "autorisation" ? "destructive" : "primary"}
                  onClick={envoyer}
                  loading={enCours}
                >
                  {action === "demande"
                    ? t("envoyerDemande")
                    : action === "autorisation"
                      ? t("autoriserReouverture")
                      : t("clore")}
                </Button>
              </div>
            </section>
          ) : null}
        </SheetBody>
        {!action && actions.length > 0 ? (
          <SheetFooter className="flex flex-wrap justify-end gap-2">
            {actions.map((a, i) => (
              <Button
                key={a.id}
                variant={i === 0 ? "primary" : "secondary"}
                onClick={() => choisir(a.id)}
              >
                {a.libelle}
              </Button>
            ))}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

const DECISION = "DECISION";

function DialogueNouvelleReclamation({
  deliberation: d,
  situations,
  onFermer,
}: {
  deliberation: DeliberationVue;
  situations: SituationVue[];
  onFermer: () => void;
}) {
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const [situationId, setSituationId] = useState<string>();
  const [ecs, setEcs] = useState<ECContestable[]>([]);
  const [contestation, setContestation] = useState<string>(DECISION);
  const [objet, setObjet] = useState("");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string>();
  const [chargement, demarrerChargement] = useTransition();
  const [enCours, demarrer] = useTransition();
  const situation = situations.find((s) => String(s.id) === situationId);

  function choisirEtudiant(v: string) {
    setSituationId(v || undefined);
    setContestation(DECISION);
    setEcs([]);
    if (!v) return;
    demarrerChargement(async () => {
      const resultat = await chargerEcsContestables(Number(v));
      if (resultat.ok) setEcs(resultat.valeur);
    });
  }

  function envoyer() {
    if (!situation) {
      setErreur(t("choisissezEtudiant"));
      return;
    }
    if (!objet.trim() || !motif.trim()) {
      setErreur(t("objetMotifObligatoires"));
      return;
    }
    demarrer(async () => {
      const resultat = await enregistrerReclamation(d.id, {
        inscriptionAnnuelleId: situation.inscriptionAnnuelleId,
        resultatEcId: contestation === DECISION ? undefined : Number(contestation),
        objet,
        motif,
      });
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      if (resultat.valeur.statut === "HORS_DELAI") {
        toast.warning(t("reclamationHorsDelai"), {
          description: t("enregistreePuisCloseDeposee", { numero: resultat.valeur.numero }),
        });
      } else {
        toast.success(t("reclamationEnregistree"), { description: resultat.valeur.numero });
      }
      onFermer();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("enregistrerReclamation")}</DialogTitle>
          <DialogDescription>{t("noteEcOuDecision")}</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="etudiant" required>
            {t("etudiant")}
          </FieldLabel>
          <Combobox
            id="etudiant"
            options={situations.map((s) => ({
              value: String(s.id),
              label: `${s.nom} ${s.prenom} · ${s.matricule}`,
            }))}
            value={situationId}
            onValueChange={choisirEtudiant}
            placeholder={t("nomOuMatricule")}
            searchPlaceholder={t("nomOuMatricule")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="contestation" required>
            {t("contestation")}
          </FieldLabel>
          <Combobox
            id="contestation"
            options={[
              { value: DECISION, label: t("decisionJury") },
              ...ecs.map((e) => ({
                value: String(e.resultatEcId),
                label: `${e.code} · ${e.libelle}`,
              })),
            ]}
            value={contestation}
            onValueChange={(v) => setContestation(v || DECISION)}
            disabled={!situation || chargement}
          />
          <FieldDescription>{t("ecSituationVigueurEtudiant")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="objet" required>
            {t("objet")}
          </FieldLabel>
          <Input
            id="objet"
            value={objet}
            onChange={(e) => setObjet(e.target.value)}
            placeholder={t("exNoteExamenMal")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="motif-reclamation" required>
            {t("motif")}
          </FieldLabel>
          <Textarea
            id="motif-reclamation"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={3}
          />
        </Field>
        {erreur ? (
          <Alert variant="danger">
            <AlertDescription>{erreur}</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="secondary" onClick={onFermer}>
            {t("annuler")}
          </Button>
          <Button variant="primary" onClick={envoyer} loading={enCours}>
            {t("enregistrer")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
