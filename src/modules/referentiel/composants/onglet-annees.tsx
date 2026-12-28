"use client";

import { CalendarRange, Plus } from "lucide-react";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useFormatage } from "@/i18n/formatage";
import { traduireEntree, useTexte } from "@/i18n/texte";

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
import { anneeModifiable, STATUT_ANNEE, TRANSITION_SUIVANTE, TYPE_SESSION } from "../libelles";
import { TYPES_SESSION, type AnneeVue, type SemestreVue, type SessionVue } from "../types";

/** Confirmation des transitions définitives (clôture, archivage). */
const CONFIRMATIONS = {
  cloture: "referentiel.ecrans.confirmations.cloture",
  archivage: "referentiel.ecrans.confirmations.archivage",
} as const;

const STATUT_ATTEINT = {
  ouverture: "referentiel.ecrans.statutAtteint.ouverture",
  cloture: "referentiel.ecrans.statutAtteint.cloture",
  archivage: "referentiel.ecrans.statutAtteint.archivage",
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
  const tx = useTranslations("referentiel.ecrans");
  if (annees.length === 0) {
    return (
      <EmptyState
        icon={<CalendarRange />}
        title={tx("aucuneAnneeAcademique")}
        description={tx("creezPremiereAnneeExemple")}
        action={
          <Button variant="primary" onClick={onNouvelleAnnee}>
            <Plus />
            {tx("creerPremiereAnnee")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label={tx("anneesAcademiques")}>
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
  const texte = useTexte();
  const { formaterDate } = useFormatage();
  const tx = useTranslations("referentiel.ecrans");
  const modifiable = anneeModifiable(annee);
  const statut = traduireEntree(texte, STATUT_ANNEE[annee.statut]);
  const sessionsLibres = TYPES_SESSION.some((t) => !sessions.some((s) => s.type === t));

  const colonnesSemestres: DataGridColumn<SemestreVue>[] = [
    { id: "rang", header: tx("rang"), accessor: (s) => s.rang, numeric: true },
    {
      id: "libelle",
      header: tx("libelle"),
      accessor: (s) => s.libelle,
      cell: (s) => <span className="font-medium text-fg-primary">{s.libelle}</span>,
    },
  ];
  const colonnesSessions: DataGridColumn<SessionVue>[] = [
    {
      id: "type",
      header: tx("session"),
      accessor: (s) => texte(TYPE_SESSION[s.type]),
      cell: (s) => (
        <span className="font-medium text-fg-primary">{texte(TYPE_SESSION[s.type])}</span>
      ),
    },
    {
      id: "debut",
      header: tx("debut"),
      accessor: (s) => s.dateDebut,
      cell: (s) => formaterDate(s.dateDebut, "UTC"),
    },
    {
      id: "fin",
      header: tx("fin"),
      accessor: (s) => s.dateFin,
      cell: (s) => formaterDate(s.dateFin, "UTC"),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {tx("titreAnnee", { code: annee.code })}
            <Badge variant={statut.couleur}>{statut.libelle}</Badge>
          </CardTitle>
          <CardDescription>
            {tx("duAu", {
              debut: formaterDate(annee.dateDebut, "UTC"),
              fin: formaterDate(annee.dateFin, "UTC"),
            })}
          </CardDescription>
          <CardAction>
            <TransitionAnnee annee={annee} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {annee.statut === "EN_PREPARATION" ? (
            <Alert variant="info">
              <AlertDescription>{tx("ajoutezSemestresSessionsPuis")}</AlertDescription>
            </Alert>
          ) : null}
          {annee.statut === "OUVERTE" ? (
            <Alert variant="success">
              <AlertDescription>{tx("anneeCoursElleAccepte")}</AlertDescription>
            </Alert>
          ) : null}
          {!modifiable ? (
            <Alert variant="warning">
              <AlertDescription>
                {tx("anneeNeChangePlus", { statut: statut.libelle })}
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{tx("semestres")}</CardTitle>
            <CardDescription>{tx("niModifiablesNiSupprimables")}</CardDescription>
            {modifiable ? (
              <CardAction>
                <Button variant="secondary" size="sm" onClick={onAjouterSemestre}>
                  <Plus />
                  {tx("ajouterSemestre")}
                </Button>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <DataGrid
              data={[...semestres]}
              columns={colonnesSemestres}
              getRowId={(s) => String(s.id)}
              emptyTitle={tx("aucunSemestre")}
              emptyDescription={modifiable ? tx("ajoutezPremierSemestreAnnee") : undefined}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{tx("sessionsEvaluation")}</CardTitle>
            <CardDescription>{tx("sessionNormaleRattrapagePlus")}</CardDescription>
            {modifiable && sessionsLibres ? (
              <CardAction>
                <Button variant="secondary" size="sm" onClick={onAjouterSession}>
                  <Plus />
                  {tx("ajouterSession")}
                </Button>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <DataGrid
              data={[...sessions]}
              columns={colonnesSessions}
              getRowId={(s) => String(s.id)}
              emptyTitle={tx("aucuneSession")}
              emptyDescription={modifiable ? tx("ajoutezSessionNormaleAnnee") : undefined}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Action vers le statut suivant ; clôturer et archiver demandent une confirmation. */
function TransitionAnnee({ annee }: { annee: AnneeVue }) {
  const texte = useTexte();
  const tx = useTranslations("referentiel.ecrans");
  const [enCours, demarrer] = useTransition();
  const suivante = TRANSITION_SUIVANTE[annee.statut];
  if (!suivante) return null;
  const { transition } = suivante;
  const libelle = texte(suivante.libelle);

  function appliquer() {
    demarrer(async () => {
      const resultat = await changerStatutAnnee(annee.id, transition);
      if (resultat.ok)
        toast.success(
          tx("annee", { code: annee.code, transition: texte(STATUT_ATTEINT[transition]) }),
        );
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
      description={texte(CONFIRMATIONS[transition])}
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
  const { formaterDate } = useFormatage();
  const texte = useTexte();
  const statut = traduireEntree(texte, STATUT_ANNEE[annee.statut]);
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
          {formaterDate(annee.dateDebut, "UTC")} – {formaterDate(annee.dateFin, "UTC")}
        </span>
      </span>
      <Badge variant={statut.couleur}>{statut.libelle}</Badge>
    </button>
  );
}
