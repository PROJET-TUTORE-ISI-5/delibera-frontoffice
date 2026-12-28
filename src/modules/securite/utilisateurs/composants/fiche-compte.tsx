"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  SheetBody,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { TraducteurLibre } from "@/i18n/cles";
import { useFormatage } from "@/i18n/formatage";

import {
  heureDans,
  libelleDerniereConnexion,
  libelleEtatDeliberation,
  libellePerimetre,
  libellePeriode,
  libelleStatut,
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
  const t = useTranslations("securite.utilisateurs.fiche");
  const tout = useTranslations();
  const libre = tout as unknown as TraducteurLibre;
  const f = useFormatage();
  const echecs = compte.nbEchecs;
  const invite = compte.statut === "INVITATION_ENVOYEE";
  const finVerrou =
    compte.statut === "VERROUILLE" ? heureDans(compte.verrouilleJusqua, fuseau) : undefined;
  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {compte.prenom} {compte.nom}
        </SheetTitle>
        <SheetDescription>
          {compte.creeLe
            ? t("creeLe", { email: compte.email, date: f.formaterDate(compte.creeLe, fuseau) })
            : compte.email}
        </SheetDescription>
      </SheetHeader>
      <SheetBody className="pb-5">
        <Section titre={t("compte")}>
          <Ligne
            libelle={t("statut")}
            valeur={
              finVerrou
                ? t("statutJusqua", {
                    statut: libelleStatut(libre, compte.statut),
                    heure: finVerrou,
                  })
                : libelleStatut(libre, compte.statut)
            }
          />
          {invite ? <p className="py-2.5 text-sm text-fg-tertiary">{t("invitation")}</p> : null}
          {compte.partage && !invite ? (
            <p className="py-2.5 text-sm text-fg-tertiary">{t("partage")}</p>
          ) : null}
          {invite ? null : (
            <>
              <Ligne
                libelle={t("derniereConnexion")}
                aide={compte.derniereConnexion ? t("echecs", { nombre: echecs }) : undefined}
                valeur={libelleDerniereConnexion(
                  libre,
                  f,
                  compte.derniereConnexion,
                  maintenant,
                  fuseau,
                )}
              />
              <Ligne libelle={t("sessions")} valeur={compte.sessionsOuvertes} />
            </>
          )}
        </Section>

        <Section titre={t("roles")}>
          {compte.affectations.length === 0 ? (
            <p className="py-2.5 text-sm text-fg-tertiary">{t("aucunRole")}</p>
          ) : (
            compte.affectations.map((a) => (
              <Ligne
                key={a.id}
                libelle={a.roleLibelle}
                aide={
                  a.valide
                    ? libellePerimetre(libre, a)
                    : t("horsPeriode", { perimetre: libellePerimetre(libre, a) })
                }
                valeur={libellePeriode(libre, f, a, fuseau)}
              />
            ))
          )}
        </Section>

        {/* Invitation en attente : ni jurys ni sécurité du compte (décision 0044). */}
        {invite ? null : (
          <>
            <Section titre={t("jurys")}>
              {compte.jurys.length === 0 ? (
                <p className="py-2.5 text-sm text-fg-tertiary">{t("aucunJury")}</p>
              ) : (
                compte.jurys.map((j) => (
                  <Ligne
                    key={j.deliberationId}
                    libelle={t(j.qualite === "PRESIDENT" ? "presidence" : "membre", {
                      libelle: j.libelle,
                    })}
                    valeur={libelleEtatDeliberation(libre, j.etat)}
                  />
                ))
              )}
            </Section>

            <Section titre={t("double")}>
              <Ligne
                libelle={t("application")}
                aide={compte.doubleAuthentificationExigee ? t("exigee") : t("facultative")}
                valeur={
                  compte.totpEnregistreLe
                    ? t("enregistreeLe", { date: f.formaterDate(compte.totpEnregistreLe, fuseau) })
                    : t("nonEnregistree")
                }
              />
            </Section>
            {compte.totpEnregistreLe ? (
              <div className="flex flex-col items-start gap-2 pt-3">
                <Button variant="secondary" onClick={onReinitialiserDoubleAuthentification}>
                  <RefreshCw />
                  {tout("securite.utilisateurs.menu.reinitialiser")}
                </Button>
                <p className="text-xs text-fg-tertiary">{t("reinitialiserAide")}</p>
              </div>
            ) : null}
          </>
        )}
      </SheetBody>
      <SheetFooter>
        <Button variant="secondary" onClick={onFermer}>
          {tout("commun.fermer")}
        </Button>
        {compte.statut !== "DESACTIVE" ? (
          <Button variant="primary" onClick={onModifier}>
            {tout("securite.utilisateurs.menu.modifier")}
          </Button>
        ) : null}
      </SheetFooter>
    </>
  );
}
