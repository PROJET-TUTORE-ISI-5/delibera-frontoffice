"use client";

import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  SheetBody,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formaterDate } from "@/lib/format";

import {
  ETAT_DELIBERATION,
  heureDans,
  libelleDerniereConnexion,
  libellePerimetre,
  libellePeriode,
  STATUT,
} from "../libelles";
import type { CompteDetail } from "../types";

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <h3 className="pt-5 pb-2 text-sm font-medium text-fg-primary">{titre}</h3>
      <dl className="flex flex-col divide-y divide-border-divider">{children}</dl>
    </section>
  );
}

function Ligne({
  libelle,
  aide,
  valeur,
}: {
  libelle: ReactNode;
  aide?: ReactNode;
  valeur: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="flex flex-col">
        <span className="text-sm text-fg-primary">{libelle}</span>
        {aide ? <span className="text-xs text-fg-tertiary">{aide}</span> : null}
      </dt>
      <dd className="text-right text-sm font-medium text-fg-primary tabular-nums">{valeur}</dd>
    </div>
  );
}

/** Contenu du panneau « fiche d'un compte » (maquette « Utilisateurs – fiche d’un compte »). */
export function FicheCompte({
  compte,
  fuseau,
  maintenant,
  onModifier,
  onReinitialiserDoubleAuthentification,
  onFermer,
}: {
  compte: CompteDetail;
  fuseau: string;
  maintenant: Date;
  onModifier: () => void;
  onReinitialiserDoubleAuthentification: () => void;
  onFermer: () => void;
}) {
  const echecs = compte.nbEchecs;
  const finVerrou =
    compte.statut === "VERROUILLE" ? heureDans(compte.verrouilleJusqua, fuseau) : undefined;
  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {compte.prenom} {compte.nom}
        </SheetTitle>
        <SheetDescription>
          {compte.email} · compte créé le {formaterDate(compte.creeLe, fuseau)}
        </SheetDescription>
      </SheetHeader>
      <SheetBody className="pb-5">
        <Section titre="Compte">
          <Ligne
            libelle="Statut"
            valeur={`${STATUT[compte.statut].libelle}${finVerrou ? ` jusqu’à ${finVerrou}` : ""}`}
          />
          <Ligne
            libelle="Dernière connexion"
            aide={
              compte.derniereConnexion
                ? echecs === 0
                  ? "aucun échec depuis"
                  : `${echecs} échec${echecs > 1 ? "s" : ""} depuis`
                : undefined
            }
            valeur={libelleDerniereConnexion(compte.derniereConnexion, maintenant, fuseau)}
          />
          <Ligne libelle="Sessions ouvertes" valeur={compte.sessionsOuvertes} />
        </Section>

        <Section titre="Rôles et périmètres">
          {compte.affectations.length === 0 ? (
            <p className="py-2.5 text-sm text-fg-tertiary">Aucun rôle attribué.</p>
          ) : (
            compte.affectations.map((a) => (
              <Ligne
                key={a.id}
                libelle={a.roleLibelle}
                aide={`${libellePerimetre(a)}${a.valide ? "" : " · hors période"}`}
                valeur={libellePeriode(a, fuseau)}
              />
            ))
          )}
        </Section>

        <Section titre="Jurys">
          {compte.jurys.length === 0 ? (
            <p className="py-2.5 text-sm text-fg-tertiary">Aucune désignation dans un jury.</p>
          ) : (
            compte.jurys.map((j) => (
              <Ligne
                key={j.deliberationId}
                libelle={`${j.qualite === "PRESIDENT" ? "Présidence" : "Membre"} · ${j.libelle}`}
                valeur={ETAT_DELIBERATION[j.etat]}
              />
            ))
          )}
        </Section>

        <Section titre="Double authentification">
          <Ligne
            libelle="Application d’authentification"
            aide={compte.doubleAuthentificationExigee ? "Exigée par l’école" : "Facultative"}
            valeur={
              compte.totpEnregistreLe
                ? `Enregistrée le ${formaterDate(compte.totpEnregistreLe, fuseau)}`
                : "Non enregistrée"
            }
          />
        </Section>
        {compte.totpEnregistreLe ? (
          <div className="flex flex-col items-start gap-2 pt-3">
            <Button variant="secondary" onClick={onReinitialiserDoubleAuthentification}>
              <RefreshCw />
              Réinitialiser la double authentification
            </Button>
            <p className="text-xs text-fg-tertiary">
              À utiliser si la personne n’a plus accès à son application, après avoir vérifié son
              identité.
            </p>
          </div>
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button variant="secondary" onClick={onFermer}>
          Fermer
        </Button>
        {compte.statut !== "DESACTIVE" ? (
          <Button variant="primary" onClick={onModifier}>
            Modifier le compte
          </Button>
        ) : null}
      </SheetFooter>
    </>
  );
}
