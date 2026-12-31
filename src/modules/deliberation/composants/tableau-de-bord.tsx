"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Calculator, FileText, Gavel } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useFormatage } from "@/i18n/formatage";
import { useTexte, type Texte } from "@/i18n/texte";
import type { Formatage } from "@/lib/format";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, DecisionBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { SelectMenu } from "@/components/ui/select-menu";
import { StatCard } from "@/components/ui/stat-card";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ProcesVerbalVue } from "@/modules/documents/types";

import { lancerPreDeliberation, ouvrirSeance } from "../actions";
import { seuilCommun, versionsFigees } from "../reperes";
import { alertes, dansVue, estCasCritique, estNonStatue, type VueDossiers } from "../dossiers";
import { cleSituations, useSituations } from "../hooks/use-situations";
import { cheminDeliberation, cheminDossier, estOuverteAuJury, libelleEtat } from "../libelles";
import { CarteControles } from "./carte-controles";
import { ActionsCloture, BandeauCloture } from "./cloture-deliberation";
import { ConfirmationLot } from "./confirmation-lot";
import { SimulationSeuils } from "./simulation-seuils";
import {
  ETATS_DECISION,
  type ControlesDeliberation,
  type DeliberationVue,
  type EtatDecision,
  type RapportPreDeliberation,
  type SituationVue,
} from "../types";

/**
 * Tableau de bord d'une délibération (maquette 1, CU04, CU05) : indicateurs par résultat retenu
 * (cliquables), filtres, tableau des propositions, lancement de la pré-délibération et ouverture
 * de la séance. Les boutons suivent les permissions connues du client ; l'API décide (A8).
 */

/** Indicateurs : « Admis » regroupe les admis après rattrapage (maquette). */
const INDICATEURS: {
  id: string;
  libelle: string;
  etats: EtatDecision[];
  tone: "success" | "warning" | "danger" | "neutral" | "brand";
}[] = [
  {
    id: "admis",
    libelle: "deliberation.ecrans.indicateurs.admis",
    etats: ["ADMIS", "ADMIS_APRES_RATTRAPAGE"],
    tone: "success",
  },
  {
    id: "a-deliberer",
    libelle: "deliberation.ecrans.indicateurs.a-deliberer",
    etats: ["A_DELIBERER"],
    tone: "warning",
  },
  {
    id: "sous-condition",
    libelle: "deliberation.ecrans.indicateurs.sous-condition",
    etats: ["SOUS_CONDITION"],
    tone: "brand",
  },
  {
    id: "ajourne",
    libelle: "deliberation.ecrans.indicateurs.ajourne",
    etats: ["AJOURNE"],
    tone: "danger",
  },
  {
    id: "dette",
    libelle: "deliberation.ecrans.indicateurs.dette",
    etats: ["BLOQUE_POUR_DETTE"],
    tone: "neutral",
  },
];

const TOUS = "TOUS";

export function TableauDeBord({
  deliberation: d,
  situations: initiales,
  peutLancer,
  peutOuvrirSeance,
  peutStatuer = false,
  peutValider = false,
  peutPublier = false,
  peutComposerJury = false,
  peutReclamations = false,
  peutDocuments = false,
  pvSigne,
  controles,
  peutSimuler = false,
  fictif,
  fuseau,
}: {
  deliberation: DeliberationVue;
  situations: SituationVue[];
  peutLancer: boolean;
  peutOuvrirSeance: boolean;
  /** Membre du jury de cette délibération : décision en lot. */
  peutStatuer?: boolean;
  /** Président du jury (DELIB_VALIDER) : valider et clôturer. */
  peutValider?: boolean;
  /** PV_GENERER : publier les résultats. */
  peutPublier?: boolean;
  /** JURY_CONSTITUER : composer le jury. */
  peutComposerJury?: boolean;
  /** RECLAMATION_TRAITER ou président du jury : lien vers les réclamations. */
  peutReclamations?: boolean;
  /** PV_GENERER, DOSSIER_CONSULTER ou jury : lien vers les procès-verbaux. */
  peutDocuments?: boolean;
  /** Dernière version signée du PV, si l'utilisateur lit les PV. */
  pvSigne?: ProcesVerbalVue;
  /** « Prêt à clôturer ? » (décision 0046), si l'utilisateur peut le lire. */
  controles?: ControlesDeliberation | null;
  /** DOSSIER_CONSULTER ou jury : simuler des seuils pendant la séance (décision 0047). */
  peutSimuler?: boolean;
  fictif: boolean;
  fuseau: string;
}) {
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const texte = useTexte();
  const { formaterNote, formaterDateHeure } = useFormatage();
  const colonnes = useMemo(() => creerColonnes(texte, formaterNote), [texte, formaterNote]);
  const client = useQueryClient();
  const situations = useSituations(d.id, initiales, fictif);
  const [vue, setVue] = useState<VueDossiers>("tous");
  const [etat, setEtat] = useState<string>(TOUS);
  /** Carte d'indicateur active ; exclusive avec le menu « État ». */
  const [carte, setCarte] = useState<string>();
  const [filiere, setFiliere] = useState<string>(TOUS);
  const [recherche, setRecherche] = useState("");
  const seuil = seuilCommun(d.regles);
  const [rapport, setRapport] = useState<RapportPreDeliberation>();
  const [selection, setSelection] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string>();
  const [lancement, demarrerLancement] = useTransition();
  const [seance, demarrerSeance] = useTransition();

  const filieres = useMemo(
    () => [...new Set(situations.map((s) => s.filiere).filter((f): f is string => !!f))].sort(),
    [situations],
  );
  const indicateur = INDICATEURS.find((i) => i.id === carte);
  const visibles = useMemo(() => {
    const texte = recherche.trim().toLowerCase();
    return situations.filter(
      (s) =>
        dansVue(s, vue) &&
        (indicateur
          ? indicateur.etats.includes(s.etatRetenu)
          : etat === TOUS || s.etatRetenu === etat) &&
        (filiere === TOUS || s.filiere === filiere) &&
        (!texte ||
          s.matricule.toLowerCase().includes(texte) ||
          `${s.nom} ${s.prenom}`.toLowerCase().includes(texte)),
    );
  }, [situations, vue, etat, indicateur, filiere, recherche]);
  const critiques = situations.filter(estCasCritique).length;
  const nonStatues = situations.filter(estNonStatue).length;

  function choisirEtat(valeur: string) {
    setEtat(valeur);
    setCarte(undefined);
  }

  function choisirCarte(id: string) {
    setCarte(carte === id ? undefined : id);
    setEtat(TOUS);
  }

  const compte = (etats: EtatDecision[]) =>
    situations.filter((s) => etats.includes(s.etatRetenu)).length;
  const relancable = d.statut === "EN_PREPARATION" || d.statut === "PRE_DELIBEREE";
  const version = situations[0]?.version;
  const apresRattrapage = compte(["ADMIS_APRES_RATTRAPAGE"]);
  const enLot = peutStatuer && estOuverteAuJury(d.statut);
  /** Propositions confirmables en lot : ni à délibérer, ni déjà décidées. */
  const confirmables = situations
    .filter(
      (s) => selection.includes(String(s.id)) && s.etatPropose !== "A_DELIBERER" && !s.etatDecide,
    )
    .map((s) => s.propositionId);
  const ignorees = selection.length - confirmables.length;

  function rafraichir() {
    void client.invalidateQueries({ queryKey: cleSituations(d.id) });
    router.refresh();
  }

  function lancer() {
    setErreur(undefined);
    demarrerLancement(async () => {
      const resultat = await lancerPreDeliberation(d.id);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      setRapport(resultat.valeur);
      toast.success(t("preDeliberationTerminee"), {
        description: t("situationsCalculees", { situations: resultat.valeur.situations }),
      });
      rafraichir();
    });
  }

  function ouvrir() {
    setErreur(undefined);
    demarrerSeance(async () => {
      const resultat = await ouvrirSeance(d.id);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(t("seanceOuverte"), { description: t("juryPeutStatuerDossiers") });
      rafraichir();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {erreur ? (
        <Alert variant="danger">
          <AlertDescription>{erreur}</AlertDescription>
        </Alert>
      ) : null}
      <BandeauCloture
        deliberation={d}
        fuseau={fuseau}
        lienReclamations={peutReclamations}
        pvSigne={pvSigne}
      />
      {controles ? <CarteControles controles={controles} /> : null}
      {rapport ? <RapportLancement rapport={rapport} /> : null}
      {lancement ? (
        <Alert variant="info">
          <AlertTitle>{t("calculSituationsCours")}</AlertTitle>
          <AlertDescription>{t("jusqu30Secondes500")}</AlertDescription>
        </Alert>
      ) : null}

      <Reperes deliberation={d} peutComposerJury={peutComposerJury} />

      {situations.length === 0 ? (
        <EmptyState
          icon={<Calculator />}
          title={t("aucunePropositionCalculee")}
          description={
            peutLancer ? t("lancezPreDeliberationDelibera") : t("preDeliberationEncoreEte")
          }
          action={
            peutLancer && relancable ? (
              <Button variant="primary" onClick={lancer} loading={lancement}>
                <Calculator />
                {t("lancerPreDeliberation")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <FilterBar>
            <div className="flex flex-wrap gap-2">
              <ToggleGroup
                type="single"
                variant="outline"
                aria-label={t("dossiersAffiches")}
                value={vue}
                onValueChange={(v) => v && setVue(v as VueDossiers)}
              >
                <ToggleGroupItem value="tous">
                  {t("tousN", { length: situations.length })}
                </ToggleGroupItem>
                <ToggleGroupItem value="critiques">
                  {t("casCritiques", { critiques })}
                </ToggleGroupItem>
                <ToggleGroupItem value="non-statues">
                  {t("nonStatues", { nonStatues })}
                </ToggleGroupItem>
              </ToggleGroup>
              {filieres.length > 1 ? (
                <SelectMenu
                  label={t("filiere")}
                  allLabel={t("toutes")}
                  value={filiere}
                  onValueChange={setFiliere}
                  options={[
                    { value: TOUS, label: t("toutes") },
                    ...filieres.map((f) => ({ value: f, label: f })),
                  ]}
                />
              ) : null}
              <SelectMenu
                label={t("etat")}
                allLabel={t("tous")}
                value={etat}
                onValueChange={choisirEtat}
                options={[
                  { value: TOUS, label: t("tous") },
                  ...ETATS_DECISION.map((e) => ({ value: e, label: texte(libelleEtat(e)) })),
                ]}
              />
            </div>
            <FilterSearch value={recherche} onValueChange={setRecherche} />
          </FilterBar>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {INDICATEURS.map((i) => (
              <StatCard
                key={i.id}
                value={compte(i.etats)}
                label={texte(i.libelle)}
                tone={i.tone}
                hint={
                  i.id === "admis" && apresRattrapage > 0
                    ? t("dontApresRattrapage", { apresRattrapage })
                    : undefined
                }
                active={carte === i.id}
                onClick={() => choisirCarte(i.id)}
              />
            ))}
          </div>

          {vue === "critiques" ? (
            <Alert variant="info">
              <AlertTitle>
                {critiques} cas critique{critiques > 1 ? "s" : ""}
              </AlertTitle>
              <AlertDescription>
                {seuil?.seuilLimite != null
                  ? t("dossiersEntreSeuilLimite", {
                      seuilLimite: seuil.seuilLimite,
                      seuil: seuil.seuil,
                    })
                  : t("dossiersEntreSeuilLimite2")}{" "}
                {t("ouvrezDossierOptions")}
              </AlertDescription>
            </Alert>
          ) : null}

          {enLot ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-border-subtle bg-bg-surface px-4 py-3 text-sm">
              <span className="text-fg-secondary">
                {t("decisionLotCochezPropositions")}
                {ignorees > 0 ? t("dossierCocheDelibererOu", { ignorees }) : ""}
              </span>
              <ConfirmationLot
                deliberationId={d.id}
                propositionIds={confirmables}
                onTermine={(n) => {
                  toast.success(t("decisionsEnregistrees"), {
                    description: t("propositionConfirmee", { n }),
                  });
                  setSelection([]);
                  rafraichir();
                }}
              />
            </div>
          ) : null}

          <DataGrid<SituationVue>
            data={visibles}
            columns={colonnes}
            getRowId={(s) => String(s.id)}
            onRowClick={(s) => router.push(cheminDossier(d.id, s.id))}
            selectable={enLot}
            selected={selection}
            onSelectedChange={setSelection}
            pageSize={50}
            emptyTitle={t("aucunDossier")}
            emptyDescription={t("aucunDossierCorrespondCes")}
          />
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-divider pt-4">
        <p className="text-xs text-fg-tertiary">
          {d.datePreDeliberation
            ? `${t("propositionsCalculees", { date: formaterDateHeure(`${d.datePreDeliberation}Z`, fuseau) })}${version ? t("versionSuffixe", { version }) : ""}`
            : t("preDeliberationNonLancee")}
          {d.dateSeance
            ? t("seanceOuverte2", { date: formaterDateHeure(`${d.dateSeance}Z`, fuseau) })
            : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {peutDocuments && d.statut !== "EN_PREPARATION" ? (
            <Link
              href={`${cheminDeliberation(d.id)}/proces-verbaux`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <FileText />
              {t("procesVerbaux")}
            </Link>
          ) : null}
          {peutLancer && relancable && situations.length > 0 ? (
            <ConfirmButton
              variant="secondary"
              title={t("relancerPreDeliberation2")}
              description={t("situationsRecalculeesNotesRattrapage")}
              confirmLabel={t("relancer")}
              onConfirm={lancer}
              loading={lancement}
            >
              <Calculator />
              {t("relancerPreDeliberation")}
            </ConfirmButton>
          ) : null}
          {peutOuvrirSeance && d.statut === "PRE_DELIBEREE" ? (
            <ConfirmButton
              variant="primary"
              title={t("ouvrirSeance")}
              description={t("juryPourraStatuerDossiers")}
              confirmLabel={t("ouvrirSeance2")}
              onConfirm={ouvrir}
              loading={seance}
              disabled={d.jury.length === 0}
            >
              <Gavel />
              {t("ouvrirSeance2")}
            </ConfirmButton>
          ) : null}
          {peutSimuler && estOuverteAuJury(d.statut) ? (
            <SimulationSeuils deliberationId={d.id} />
          ) : null}
          <ActionsCloture
            deliberation={d}
            peutValider={peutValider}
            peutPublier={peutPublier}
            onTermine={rafraichir}
            onVoirEnAttente={() => {
              setCarte("a-deliberer");
              setEtat(TOUS);
            }}
          />
        </div>
      </div>
    </div>
  );
}

// Fond opaque qui reprend celui de la ligne (rayée, survolée, sélectionnée), pour que les
// colonnes qui défilent ne se voient pas dessous.
const COLONNE_FIGEE = [
  "max-lg:sticky max-lg:left-0 max-lg:z-1 max-lg:bg-bg-surface",
  "max-lg:shadow-[inset_-1px_0_0_var(--color-border-divider)]",
  "max-lg:[tr:nth-child(even)>&]:bg-[color-mix(in_srgb,var(--color-bg-inset)_60%,var(--color-bg-surface))]",
  "max-lg:[tr:hover>&]:bg-[color-mix(in_srgb,var(--color-brand-blue)_6%,var(--color-bg-surface))]",
  "max-lg:[tr[data-state=selected]>&]:bg-brand-blue-soft [th&]:max-lg:bg-bg-inset",
].join(" ");

const creerColonnes = (
  texte: Texte,
  formaterNote: Formatage["formaterNote"],
): DataGridColumn<SituationVue>[] => [
  {
    id: "matricule",
    header: texte("deliberation.ecrans.colonnes.matricule"),
    accessor: (s) => s.matricule,
    sortable: true,
  },
  {
    id: "nom",
    header: texte("deliberation.ecrans.colonnes.nomPrenom"),
    // Tablette en portrait : le tableau défile en largeur, la colonne Nom reste visible.
    className: COLONNE_FIGEE,
    accessor: (s) => `${s.nom} ${s.prenom}`,
    cell: (s) => (
      <span className="flex flex-col">
        <span className="font-medium text-fg-primary">
          {s.nom} {s.prenom}
        </span>
      </span>
    ),
    sortable: true,
  },
  {
    id: "filiere",
    header: texte("deliberation.ecrans.colonnes.filiere"),
    accessor: (s) => s.filiere ?? "—",
  },
  {
    id: "annuels",
    header: texte("deliberation.ecrans.colonnes.creditsAn"),
    accessor: (s) => s.creditsAnnuels,
    numeric: true,
    sortable: true,
  },
  {
    id: "cumules",
    header: texte("deliberation.ecrans.colonnes.cumules"),
    // Colonne secondaire, masquée sous 1 280 px (revue « Adaptation tablette »).
    className: "max-xl:hidden",
    accessor: (s) => s.creditsCumules,
    numeric: true,
  },
  {
    id: "moyenne",
    header: texte("deliberation.ecrans.colonnes.moyenne"),
    accessor: (s) => s.moyenne,
    cell: (s) => formaterNote(s.moyenne),
    numeric: true,
  },
  {
    id: "proposition",
    header: texte("deliberation.ecrans.colonnes.proposition"),
    accessor: (s) => texte(libelleEtat(s.etatPropose)),
    cell: (s) => <DecisionBadge etat={s.etatPropose} />,
    sortable: true,
  },
  {
    id: "decision",
    header: texte("deliberation.ecrans.colonnes.decision"),
    accessor: (s) => (s.etatDecide ? texte(libelleEtat(s.etatDecide)) : ""),
    cell: (s) =>
      s.etatDecide ? (
        <DecisionBadge etat={s.etatDecide} />
      ) : (
        <span className="text-fg-tertiary">{texte("deliberation.ecrans.nonStatue")}</span>
      ),
  },
  {
    id: "alerte",
    header: texte("deliberation.ecrans.colonnes.alerte"),
    accessor: (s) =>
      alertes(s)
        .map((a) => texte(a.libelle))
        .join(", "),
    cell: (s) => (
      <span className="flex flex-wrap gap-1">
        {alertes(s).map((a) => (
          <Badge key={a.libelle} variant={a.variant} layout="dot">
            {texte(a.libelle)}
          </Badge>
        ))}
      </span>
    ),
  },
];

/**
 * Repères : paramètres, règles et jury (la maquette affiche ici les seuils). Les versions suivent
 * les versions actives jusqu'à l'ouverture de la séance, qui les fige (décision API 0041).
 */
function Reperes({
  deliberation: d,
  peutComposerJury,
}: {
  deliberation: DeliberationVue;
  peutComposerJury: boolean;
}) {
  const t = useTranslations("deliberation.ecrans");
  const president = d.jury.find((m) => m.qualite === "PRESIDENT");
  const membres = d.jury.filter((m) => m.qualite === "MEMBRE");
  const figees = versionsFigees(d.statut);
  return (
    <dl className="grid gap-4 rounded-(--radius-card) border border-border-subtle bg-bg-surface px-5 py-4 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-xs text-fg-tertiary uppercase">{t("reglesPassage")}</dt>
        <dd className="font-medium text-fg-primary">
          {d.regles.length > 0
            ? `${d.regles.map((r) => `${r.code} v${r.version}`).join(", ")}${figees ? "" : t("figeesSeance")}`
            : t("retenuesLancement")}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-fg-tertiary uppercase">{t("parametres")}</dt>
        <dd className="font-medium text-fg-primary">
          {d.parametres
            ? figees
              ? t("jeuFigeVersion", { version: d.parametres.version })
              : t("jeuRetenuVersionFige", { version: d.parametres.version })
            : t("retenusLancement")}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-fg-tertiary uppercase">{t("jury")}</dt>
        <dd className="font-medium text-fg-primary">
          {president
            ? t("resumeJury", {
                president: president.nomComplet ?? t("president"),
                membres: membres.length,
              })
            : t("nonConstitue")}
          {peutComposerJury ? (
            <Link
              href={`${cheminDeliberation(d.id)}/jury`}
              className="ml-2 text-sm font-normal text-brand-blue hover:underline"
            >
              {d.statut === "CLOTUREE" ? t("voir") : president ? t("modifier") : t("constituer")}
            </Link>
          ) : null}
        </dd>
      </div>
    </dl>
  );
}

function RapportLancement({ rapport }: { rapport: RapportPreDeliberation }) {
  const texte = useTexte();
  const t = useTranslations("deliberation.ecrans");
  const etats = ETATS_DECISION.filter((e) => (rapport.parEtat[e] ?? 0) > 0);
  const signalements = rapport.sansRegle.length + rapport.reprisesSansDette.length;
  return (
    <Alert variant={signalements > 0 || rapport.incompletes > 0 ? "warning" : "success"}>
      <AlertTitle>
        {t("situationsCalculeesTitre", { n: rapport.situations })}
        {rapport.figee ? t("nouvellesVersionsParametresRegles") : ""}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-1">
        <span>
          {etats.map((e) => `${texte(libelleEtat(e))} : ${rapport.parEtat[e]}`).join(" · ")}
        </span>
        {rapport.incompletes > 0 ? (
          <span>{t("dossierIncompletNotesManquent", { incompletes: rapport.incompletes })}</span>
        ) : null}
        {rapport.sansRegle.length > 0 ? (
          <span>
            {t("sansRegle", {
              n: rapport.sansRegle.length,
              liste: rapport.sansRegle.map((e) => `${e.matricule} ${e.nom} ${e.prenom}`).join(", "),
            })}
          </span>
        ) : null}
        {rapport.reprisesSansDette.length > 0 ? (
          <span>
            {t("reprisesSansDette", {
              liste: rapport.reprisesSansDette.map((e) => `${e.matricule} (${e.ec})`).join(", "),
            })}
          </span>
        ) : null}
        {rapport.reprisesRattachees > 0 ? (
          <span>
            {t("repriseRattacheeLeurDette", { reprisesRattachees: rapport.reprisesRattachees })}
          </span>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
