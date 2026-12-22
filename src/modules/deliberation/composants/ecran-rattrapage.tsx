"use client";

import { Calculator, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";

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
import { formaterDateHeure } from "@/lib/format";

import { lancerPreDeliberation } from "../actions";
import {
  confirmerNoteRattrapage,
  enregistrerNotesRattrapage,
  exclureNoteRattrapage,
} from "../actions-rattrapage";
import { useEnvoiRepris } from "../hooks/use-envoi-repris";
import { cheminDeliberation, note } from "../libelles";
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
    toast.success(`${n} note${n > 1 ? "s" : ""} enregistrée${n > 1 ? "s" : ""}`);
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
      toast.success(action === "confirmer" ? "Note confirmée" : "Note exclue", {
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
      toast.success("Pré-délibération relancée", {
        description: `${resultat.valeur.situations} situations recalculées.`,
      });
      setVue((v) => ({ ...v, notesApresCalcul: 0 }));
      router.refresh();
    });
  }

  if (!vue.calculDisponible) {
    return (
      <EmptyState
        icon={<Calculator />}
        title="Notes attendues inconnues"
        description="Les notes de rattrapage attendues se déduisent de la session normale : lancez d’abord la pré-délibération depuis le suivi de la délibération."
        action={
          <Link
            href={cheminDeliberation(d.id)}
            className={buttonVariants({ variant: "secondary" })}
          >
            Suivi de la délibération
          </Link>
        }
      />
    );
  }

  const colonnes: DataGridColumn<LigneRattrapage>[] = [
    { id: "matricule", header: "Matricule", accessor: (l) => l.matricule, sortable: true },
    {
      id: "nom",
      header: "Nom",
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
      header: "Note SN",
      accessor: (l) => l.noteSessionNormale,
      cell: (l) => note(l.noteSessionNormale),
      numeric: true,
    },
    {
      id: "rat",
      header: "Note RAT",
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
            aria-label={`Note de rattrapage de ${l.matricule} en ${l.codeEC}`}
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
      header: "Statut",
      accessor: (l) => badgeLigne(l, brouillon[l.inscriptionPedagogiqueId]).libelle,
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
                Confirmer
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={verrouille}
                onClick={() => traiter(l, "exclure")}
              >
                Exclure
              </Button>
            </span>
          );
        }
        const badge = badgeLigne(l, texte);
        return (
          <span className="flex items-center gap-1">
            <Badge variant={badge.variant} layout="dot">
              {badge.libelle}
            </Badge>
            {vue.modifiable && texte === undefined && l.etat === "CONFIRMEE" ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={verrouille}
                onClick={() => traiter(l, "exclure")}
              >
                Exclure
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
              ? `La délibération est en séance depuis le ${formaterDateHeure(d.dateSeance, fuseau)}`
              : "La séance de délibération a eu lieu"}
          </AlertTitle>
          <AlertDescription>
            Les notes de rattrapage ne peuvent plus être importées ni modifiées. Une erreur se
            corrige par une réclamation, après la publication des résultats.
          </AlertDescription>
        </Alert>
      ) : !vue.modifiable ? (
        <Alert variant="info">
          <AlertDescription>
            Lecture seule : la saisie des notes de rattrapage est réservée au gestionnaire
            (RATTRAPAGE_SAISIR).
          </AlertDescription>
        </Alert>
      ) : null}

      {!ouverteAuJury && vue.notesApresCalcul > 0 ? (
        <Alert variant="warning">
          <AlertTitle>Pré-délibération à relancer</AlertTitle>
          <AlertDescription>
            Les propositions ont été calculées le{" "}
            {formaterDateHeure(vue.datePreDeliberation, fuseau)}, avant {vue.notesApresCalcul} de
            ces notes. Relancez la pré-délibération pour qu’elles remplacent les notes de session
            normale.
          </AlertDescription>
        </Alert>
      ) : null}

      {vue.modifiable && c.signalees > 0 ? (
        <Alert variant="warning">
          <AlertTitle>
            {c.signalees > 1
              ? `${c.signalees} notes portent sur un EC déjà validé en session normale`
              : "1 note porte sur un EC déjà validé en session normale"}
          </AlertTitle>
          <AlertDescription>
            À la pré-délibération, la note de rattrapage remplace celle de la session normale, même
            si elle est plus basse. Confirmez chaque note pour la garder, ou excluez-la : le calcul
            reprend alors la session normale.
          </AlertDescription>
        </Alert>
      ) : null}

      {coupure ? (
        <BandeauCoupure
          coupure={coupure}
          enCours={enCours}
          texte="Les notes ne sont pas encore envoyées. Elles restent saisies ici : ne fermez pas la page. Elles partiront dès le retour de la connexion."
          onReessayer={reessayer}
          onModifier={abandonner}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          value={c.attendues}
          label="Notes attendues"
          active={onglet === "toutes"}
          onClick={() => setOnglet("toutes")}
        />
        <StatCard
          value={c.saisies}
          label="Saisies"
          tone="success"
          active={onglet === "saisies"}
          onClick={() => setOnglet("saisies")}
        />
        <StatCard value={c.absences} label="Absences" />
        <StatCard
          value={c.aSaisir}
          label="À saisir"
          tone="warning"
          active={onglet === "a-saisir"}
          onClick={() => setOnglet("a-saisir")}
        />
        <StatCard
          value={c.signalees}
          label="Signalées"
          tone="danger"
          active={onglet === "signalees"}
          onClick={() => setOnglet("signalees")}
        />
      </div>

      <FilterBar>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="Notes affichées"
          value={onglet}
          onValueChange={(v) => v && setOnglet(v as OngletRattrapage)}
        >
          {ONGLETS.map((o) => (
            <ToggleGroupItem key={o.valeur} value={o.valeur}>
              {o.libelle} ({nombreDansOnglet(vue.lignes, o.valeur)})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSearch
          value={recherche}
          onValueChange={setRecherche}
          placeholder="Matricule, nom ou EC"
        />
      </FilterBar>

      <DataGrid
        data={lignes}
        columns={colonnes}
        getRowId={(l) => String(l.inscriptionPedagogiqueId)}
        emptyTitle={vue.lignes.length === 0 ? "Aucune note attendue" : "Aucune note"}
        emptyDescription={
          vue.lignes.length === 0
            ? "Tous les EC sont acquis en session normale."
            : "Aucune note ne correspond à ces critères."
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
            Annuler les modifications
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            {invalides > 0 ? (
              <span className="text-sm text-badge-red">
                {invalides > 1 ? `${invalides} notes à corriger` : "1 note à corriger"}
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
                Relancer la pré-délibération
              </Button>
            ) : null}
            <Button
              variant="primary"
              disabled={notes.length === 0 || invalides > 0 || verrouille}
              loading={enCours}
              onClick={enregistrer}
            >
              {notes.length > 1
                ? `Enregistrer ${notes.length} notes`
                : `Enregistrer ${notes.length} note`}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
