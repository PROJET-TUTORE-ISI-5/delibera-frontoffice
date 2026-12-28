"use client";

import { Calculator, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/ui/stat-card";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { lancerPreDeliberation } from "../actions";
import {
  confirmerNoteRattrapage,
  enregistrerNotesRattrapage,
  exclureNoteRattrapage,
} from "../actions-rattrapage";
import { useEnvoiRepris } from "../hooks/use-envoi-repris";
import { cheminDeliberation } from "../libelles";
import {
  aEnvoyer,
  badgeLigne,
  type Brouillon,
  compteurs,
  correspond,
  dansOnglet,
  lireSaisie,
  nombreDansOnglet,
  ONGLETS,
  type OngletRattrapage,
  texteInitial,
} from "../rattrapage";
import type { DeliberationVue, LigneRattrapage, RattrapageVue, ResultatAction } from "../types";
import { BandeauCoupure } from "./bandeau-coupure";

/**
 * Écran « Résultats de rattrapage » (CU07, décision 0032 de l'API) : notes attendues, saisie au
 * tableau, notes signalées à confirmer ou exclure ; lecture seule une fois la séance ouverte.
 */
export function EcranRattrapage({
  deliberation: d,
  rattrapage,
  peutRelancer,
  fuseau,
}: {
  deliberation: DeliberationVue;
  rattrapage: RattrapageVue;
  /** PREDELIB_LANCER : le bouton « Relancer la pré-délibération ». */
  peutRelancer: boolean;
  fuseau: string;
}) {
  const traduire = useTexte();
  const { formaterDateHeure, formaterNote: note } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const [vue, setVue] = useState(rattrapage);
  const [brouillon, setBrouillon] = useState<Brouillon>({});
  const [onglet, setOnglet] = useState<OngletRattrapage>("toutes");
  const [recherche, setRecherche] = useState("");
  const [erreur, setErreur] = useState<string>();
  const [traitement, demarrerTraitement] = useTransition();
  const [relance, demarrerRelance] = useTransition();
  /** Nombre de notes du dernier envoi, pour le message de réussite. */
  const envoyees = useRef(0);

  const {
    envoyer: envoyerRepris,
    enCours,
    coupure,
    reessayer,
    abandonner,
  } = useEnvoiRepris<ResultatAction<RattrapageVue>>((resultat) => {
    if (!resultat.ok) {
      setErreur(resultat.message);
      return;
    }
    const n = envoyees.current;
    toast.success(t("notesEnregistrees", { n }));
    setVue(resultat.valeur);
    setBrouillon({});
    router.refresh();
  });

  const { notes, invalides } = aEnvoyer(vue.lignes, brouillon);
  const modifiee = Object.keys(brouillon).length > 0;
  const c = compteurs(vue.lignes);
  const lignes = useMemo(
    () => vue.lignes.filter((l) => dansOnglet(l, onglet) && correspond(l, recherche)),
    [vue.lignes, onglet, recherche],
  );
  const verrouille = !vue.modifiable || coupure !== undefined || enCours || traitement;

  function saisir(ligne: LigneRattrapage, texte: string) {
    setErreur(undefined);
    setBrouillon((b) => {
      const suite = { ...b };
      if (texte.trim() === texteInitial(ligne)) delete suite[ligne.inscriptionPedagogiqueId];
      else suite[ligne.inscriptionPedagogiqueId] = texte;
      return suite;
    });
  }

  function enregistrer() {
    if (invalides > 0 || notes.length === 0) return;
    setErreur(undefined);
    envoyees.current = notes.length;
    envoyerRepris(() => enregistrerNotesRattrapage(d.id, notes));
  }

  function traiter(ligne: LigneRattrapage, action: "confirmer" | "exclure") {
    if (ligne.noteId === null) return;
    const noteId = ligne.noteId;
    setErreur(undefined);
    demarrerTraitement(async () => {
      const resultat =
        action === "confirmer"
          ? await confirmerNoteRattrapage(d.id, noteId)
          : await exclureNoteRattrapage(d.id, noteId);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(action === "confirmer" ? t("noteConfirmee") : t("noteExclue"), {
        description: `${ligne.matricule} · ${ligne.codeEC}`,
      });
      setVue(resultat.valeur);
      router.refresh();
    });
  }

  function relancer() {
    setErreur(undefined);
    demarrerRelance(async () => {
      const resultat = await lancerPreDeliberation(d.id);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(t("preDeliberationRelancee"), {
        description: t("situationsRecalculees", { situations: resultat.valeur.situations }),
      });
      setVue((v) => ({ ...v, notesApresCalcul: 0 }));
      router.refresh();
    });
  }

  if (!vue.calculDisponible) {
    return (
      <EmptyState
        icon={<Calculator />}
        title={t("notesAttenduesInconnues")}
        description={t("notesRattrapageAttenduesSe")}
        action={
          <Link
            href={cheminDeliberation(d.id)}
            className={buttonVariants({ variant: "secondary" })}
          >
            {t("suiviDeliberation")}
          </Link>
        }
      />
    );
  }

  const colonnes: DataGridColumn<LigneRattrapage>[] = [
    {
      id: "matricule",
      header: t("colonnes.matricule"),
      accessor: (l) => l.matricule,
      sortable: true,
    },
    {
      id: "nom",
      header: t("nom"),
      accessor: (l) => `${l.nom} ${l.prenom}`,
      cell: (l) => (
        <span className="text-fg-primary">
          {l.nom} {l.prenom}
        </span>
      ),
      sortable: true,
    },
    {
      id: "ec",
      header: "EC",
      accessor: (l) => `${l.codeEC} ${l.libelleEC}`,
      filterable: true,
    },
    {
      id: "sn",
      header: t("noteSn"),
      accessor: (l) => l.noteSessionNormale,
      cell: (l) => note(l.noteSessionNormale),
      numeric: true,
    },
    {
      id: "rat",
      header: t("noteRat"),
      accessor: (l) => l.noteRattrapage,
      cell: (l) => {
        const texte = brouillon[l.inscriptionPedagogiqueId];
        const invalide = texte !== undefined && lireSaisie(texte).type === "erreur";
        return (
          <Input
            size="sm"
            className="w-28"
            rightItem="/ 20"
            inputMode="decimal"
            placeholder="—"
            aria-label={t("noteRattrapage", { matricule: l.matricule, codeEC: l.codeEC })}
            aria-invalid={invalide || undefined}
            disabled={verrouille}
            value={texte ?? texteInitial(l)}
            onChange={(e) => saisir(l, e.target.value)}
          />
        );
      },
    },
    {
      id: "statut",
      header: t("statut"),
      accessor: (l) => traduire(badgeLigne(l, brouillon[l.inscriptionPedagogiqueId]).libelle),
      filterable: true,
      cell: (l) => {
        const texte = brouillon[l.inscriptionPedagogiqueId];
        if (vue.modifiable && texte === undefined && l.etat === "SIGNALEE") {
          return (
            <span className="flex gap-1">
              <Button
                size="sm"
                variant="secondary"
                disabled={verrouille}
                onClick={() => traiter(l, "confirmer")}
              >
                {t("confirmer")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={verrouille}
                onClick={() => traiter(l, "exclure")}
              >
                {t("exclure")}
              </Button>
            </span>
          );
        }
        const badge = badgeLigne(l, texte);
        return (
          <span className="flex items-center gap-1">
            <Badge variant={badge.variant} layout="dot">
              {traduire(badge.libelle)}
            </Badge>
            {vue.modifiable && texte === undefined && l.etat === "CONFIRMEE" ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={verrouille}
                onClick={() => traiter(l, "exclure")}
              >
                {t("exclure")}
              </Button>
            ) : null}
          </span>
        );
      },
    },
  ];

  const ouverteAuJury = vue.statut !== "EN_PREPARATION" && vue.statut !== "PRE_DELIBEREE";

  return (
    <div className="flex flex-col gap-6">
      {ouverteAuJury ? (
        <Alert variant="info">
          <AlertTitle>
            {vue.statut === "EN_SEANCE" && d.dateSeance
              ? t("deliberationSeanceDepuis", {
                  dateHeure: formaterDateHeure(d.dateSeance, fuseau),
                })
              : t("seanceDeliberationEuLieu")}
          </AlertTitle>
          <AlertDescription>{t("notesRattrapagePeuventPlus")}</AlertDescription>
        </Alert>
      ) : !vue.modifiable ? (
        <Alert variant="info">
          <AlertDescription>{t("lectureSeuleRattrapage")}</AlertDescription>
        </Alert>
      ) : null}

      {!ouverteAuJury && vue.notesApresCalcul > 0 ? (
        <Alert variant="warning">
          <AlertTitle>{t("preDeliberationRelancer")}</AlertTitle>
          <AlertDescription>
            {t("notesApresCalcul", {
              date: formaterDateHeure(vue.datePreDeliberation, fuseau),
              n: vue.notesApresCalcul,
            })}
          </AlertDescription>
        </Alert>
      ) : null}

      {vue.modifiable && c.signalees > 0 ? (
        <Alert variant="warning">
          <AlertTitle>
            {c.signalees > 1
              ? t("notesPortentEcDeja", { signalees: c.signalees })
              : t("t1NotePorteEc")}
          </AlertTitle>
          <AlertDescription>{t("preDeliberationNoteRattrapage")}</AlertDescription>
        </Alert>
      ) : null}

      {coupure ? (
        <BandeauCoupure
          coupure={coupure}
          enCours={enCours}
          texte={t("notesEncoreEnvoyeesElles")}
          onReessayer={reessayer}
          onModifier={abandonner}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          value={c.attendues}
          label={t("notesAttendues")}
          active={onglet === "toutes"}
          onClick={() => setOnglet("toutes")}
        />
        <StatCard
          value={c.saisies}
          label={t("saisies")}
          tone="success"
          active={onglet === "saisies"}
          onClick={() => setOnglet("saisies")}
        />
        <StatCard value={c.absences} label={t("absences")} />
        <StatCard
          value={c.aSaisir}
          label={t("saisir")}
          tone="warning"
          active={onglet === "a-saisir"}
          onClick={() => setOnglet("a-saisir")}
        />
        <StatCard
          value={c.signalees}
          label={t("signalees")}
          tone="danger"
          active={onglet === "signalees"}
          onClick={() => setOnglet("signalees")}
        />
      </div>

      <FilterBar>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={t("notesAffichees")}
          value={onglet}
          onValueChange={(v) => v && setOnglet(v as OngletRattrapage)}
        >
          {ONGLETS.map((o) => (
            <ToggleGroupItem key={o.valeur} value={o.valeur}>
              {traduire(o.libelle)} ({nombreDansOnglet(vue.lignes, o.valeur)})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSearch
          value={recherche}
          onValueChange={setRecherche}
          placeholder={t("matriculeNomOuEc")}
        />
      </FilterBar>

      <DataGrid
        data={lignes}
        columns={colonnes}
        getRowId={(l) => String(l.inscriptionPedagogiqueId)}
        emptyTitle={vue.lignes.length === 0 ? t("aucuneNoteAttendue") : t("aucuneNote")}
        emptyDescription={
          vue.lignes.length === 0 ? t("tousEcAcquisSession") : t("aucuneNoteCorrespondCes")
        }
      />

      {erreur ? (
        <Alert variant="danger" aria-live="assertive">
          <AlertDescription>{erreur}</AlertDescription>
        </Alert>
      ) : null}

      {vue.modifiable ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="ghost"
            disabled={!modifiee || verrouille}
            onClick={() => setBrouillon({})}
          >
            {t("annulerModifications")}
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            {invalides > 0 ? (
              <span className="text-sm text-badge-red">
                {invalides > 1 ? t("notesCorriger", { invalides }) : t("t1NoteCorriger")}
              </span>
            ) : null}
            {peutRelancer && vue.notesApresCalcul > 0 ? (
              <Button
                variant="secondary"
                disabled={modifiee || verrouille}
                loading={relance}
                onClick={relancer}
              >
                <RefreshCw />
                {t("relancerPreDeliberation")}
              </Button>
            ) : null}
            <Button
              variant="primary"
              disabled={notes.length === 0 || invalides > 0 || verrouille}
              loading={enCours}
              onClick={enregistrer}
            >
              {notes.length > 1
                ? t("enregistrerNotes", { length: notes.length })
                : t("enregistrerNote", { length: notes.length })}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
