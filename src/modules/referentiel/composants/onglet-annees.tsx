"use client";

import { CalendarRange, Plus } from "lucide-react";
import { useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { changerStatutAnnee } from "../actions";
import {
  anneeModifiable,
  formaterJour,
  STATUT_ANNEE,
  TRANSITION_SUIVANTE,
  TYPE_SESSION,
} from "../libelles";
import { TYPES_SESSION, type AnneeVue, type SemestreVue, type SessionVue } from "../types";

/** Confirmation des transitions définitives (clôture, archivage). */
const CONFIRMATIONS = {
  cloture:
    "Une année clôturée ne change plus : ni semestre, ni session, ni classe, ni maquette. Elle ne pourra pas être rouverte.",
  archivage: "L’année archivée reste consultable. Elle ne pourra pas être rouverte.",
} as const;

const STATUT_ATTEINT = {
  ouverture: "ouverte",
  cloture: "clôturée",
  archivage: "archivée",
} as const;

/**
 * Onglet « Années » (CU01, lot B) : les années de l'école à gauche, l'année choisie à droite avec
 * son cycle de vie (EN_PREPARATION → OUVERTE → CLOTUREE → ARCHIVEE), ses semestres et ses sessions.
 * Une année clôturée ou archivée n'offre plus d'ajout.
 */
export function OngletAnnees({
  annees,
  anneeChoisie,
  semestres,
  sessions,
  onChoisirAnnee,
  onNouvelleAnnee,
  onAjouterSemestre,
  onAjouterSession,
}: {
  annees: readonly AnneeVue[];
  anneeChoisie?: AnneeVue;
  /** Semestres et sessions de l'année choisie. */
  semestres: readonly SemestreVue[];
  sessions: readonly SessionVue[];
  onChoisirAnnee: (id: number) => void;
  onNouvelleAnnee: () => void;
  onAjouterSemestre: () => void;
  onAjouterSession: () => void;
}) {
  if (annees.length === 0) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title="Aucune année académique"
        description="Créez la première année (par exemple 2026-2027), ajoutez ses semestres et ses sessions, puis ouvrez-la."
        action={
          <Button variant="primary" onClick={onNouvelleAnnee}>
            <Plus />
            Créer la première année
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label="Années académiques">
        <ul className="flex flex-col gap-2">
          {annees.map((a) => (
            <li key={a.id}>
              <CarteAnnee
                annee={a}
                active={a.id === anneeChoisie?.id}
                onClick={() => onChoisirAnnee(a.id)}
              />
            </li>
          ))}
        </ul>
      </nav>

      {anneeChoisie ? (
        <DetailAnnee
          annee={anneeChoisie}
          semestres={semestres}
          sessions={sessions}
          onAjouterSemestre={onAjouterSemestre}
          onAjouterSession={onAjouterSession}
        />
      ) : null}
    </div>
  );
}

function DetailAnnee({
  annee,
  semestres,
  sessions,
  onAjouterSemestre,
  onAjouterSession,
}: {
  annee: AnneeVue;
  semestres: readonly SemestreVue[];
  sessions: readonly SessionVue[];
  onAjouterSemestre: () => void;
  onAjouterSession: () => void;
}) {
  const modifiable = anneeModifiable(annee);
  const statut = STATUT_ANNEE[annee.statut];
  const sessionsLibres = TYPES_SESSION.some((t) => !sessions.some((s) => s.type === t));

  const colonnesSemestres: DataGridColumn<SemestreVue>[] = [
    { id: "rang", header: "Rang", accessor: (s) => s.rang, numeric: true },
    {
      id: "libelle",
      header: "Libellé",
      accessor: (s) => s.libelle,
      cell: (s) => <span className="font-medium text-fg-primary">{s.libelle}</span>,
    },
  ];
  const colonnesSessions: DataGridColumn<SessionVue>[] = [
    {
      id: "type",
      header: "Session",
      accessor: (s) => TYPE_SESSION[s.type],
      cell: (s) => <span className="font-medium text-fg-primary">{TYPE_SESSION[s.type]}</span>,
    },
    {
      id: "debut",
      header: "Début",
      accessor: (s) => s.dateDebut,
      cell: (s) => formaterJour(s.dateDebut),
    },
    { id: "fin", header: "Fin", accessor: (s) => s.dateFin, cell: (s) => formaterJour(s.dateFin) },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Année {annee.code}
            <Badge variant={statut.couleur}>{statut.libelle}</Badge>
          </CardTitle>
          <CardDescription>
            Du {formaterJour(annee.dateDebut)} au {formaterJour(annee.dateFin)}
          </CardDescription>
          <CardAction>
            <TransitionAnnee annee={annee} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {annee.statut === "EN_PREPARATION" ? (
            <Alert variant="info">
              <AlertDescription>
                Ajoutez les semestres et les sessions, puis ouvrez l’année : les imports
                (inscriptions, notes) exigent une année ouverte.
              </AlertDescription>
            </Alert>
          ) : null}
          {annee.statut === "OUVERTE" ? (
            <Alert variant="success">
              <AlertDescription>
                Année en cours : elle accepte les imports. Semestres, sessions, classes et maquettes
                peuvent encore être complétés.
              </AlertDescription>
            </Alert>
          ) : null}
          {!modifiable ? (
            <Alert variant="warning">
              <AlertDescription>
                Année {statut.libelle.toLowerCase()} : ses semestres, sessions, classes et maquettes
                ne changent plus.
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Semestres</CardTitle>
            <CardDescription>Ni modifiables, ni supprimables après l’ajout.</CardDescription>
            {modifiable ? (
              <CardAction>
                <Button variant="secondary" size="sm" onClick={onAjouterSemestre}>
                  <Plus />
                  Ajouter un semestre
                </Button>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <DataGrid
              data={[...semestres]}
              columns={colonnesSemestres}
              getRowId={(s) => String(s.id)}
              emptyTitle="Aucun semestre"
              emptyDescription={modifiable ? "Ajoutez le premier semestre de l’année." : undefined}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sessions d’évaluation</CardTitle>
            <CardDescription>Une session normale et une de rattrapage au plus.</CardDescription>
            {modifiable && sessionsLibres ? (
              <CardAction>
                <Button variant="secondary" size="sm" onClick={onAjouterSession}>
                  <Plus />
                  Ajouter une session
                </Button>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <DataGrid
              data={[...sessions]}
              columns={colonnesSessions}
              getRowId={(s) => String(s.id)}
              emptyTitle="Aucune session"
              emptyDescription={modifiable ? "Ajoutez la session normale de l’année." : undefined}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Action vers le statut suivant ; clôturer et archiver demandent une confirmation. */
function TransitionAnnee({ annee }: { annee: AnneeVue }) {
  const [enCours, demarrer] = useTransition();
  const suivante = TRANSITION_SUIVANTE[annee.statut];
  if (!suivante) return null;
  const { transition, libelle } = suivante;

  function appliquer() {
    demarrer(async () => {
      const resultat = await changerStatutAnnee(annee.id, transition);
      if (resultat.ok) toast.success(`Année ${annee.code} ${STATUT_ATTEINT[transition]}`);
      else toast.error(resultat.message);
    });
  }

  if (transition === "ouverture") {
    return (
      <Button variant="primary" size="sm" loading={enCours} onClick={appliquer}>
        {libelle}
      </Button>
    );
  }
  return (
    <ConfirmButton
      size="sm"
      variant={transition === "cloture" ? "destructive" : "secondary"}
      loading={enCours}
      title={`${libelle} ${annee.code} ?`}
      description={CONFIRMATIONS[transition]}
      confirmLabel={libelle}
      onConfirm={appliquer}
    >
      {libelle}
    </ConfirmButton>
  );
}

function CarteAnnee({
  annee,
  active,
  onClick,
}: {
  annee: AnneeVue;
  active: boolean;
  onClick: () => void;
}) {
  const statut = STATUT_ANNEE[annee.statut];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:shadow-(--shadow-focus) focus-visible:outline-none",
        active
          ? "border-brand-blue bg-brand-blue-soft"
          : "border-border-subtle bg-bg-surface shadow-(--shadow-card) hover:border-border-strong",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-fg-primary">{annee.code}</span>
        <span className="truncate text-xs text-fg-tertiary">
          {formaterJour(annee.dateDebut)} – {formaterJour(annee.dateFin)}
        </span>
      </span>
      <Badge variant={statut.couleur}>{statut.libelle}</Badge>
    </button>
  );
}
