import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ChoixLangue } from "@/components/langue/choix-langue";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { formaterDate } from "@/lib/format";

import { libellePerimetre } from "../../composants/liste-acces";
import type { Moi } from "../../types";
import { libellePeriode } from "../../utilisateurs/libelles";
import type { SessionReponse } from "../types";
import { DialogueApplication } from "./dialogue-application";
import { DialogueMotDePasse } from "./dialogue-mot-de-passe";
import { ChoixTheme } from "./choix-theme";
import { ListeSessions } from "./liste-sessions";

/** Ligne « libellé – valeur » d'une carte (List/Élément de la maquette). */
function Ligne({ libelle, aide, valeur }: { libelle: string; aide?: string; valeur: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="flex min-w-0 flex-col">
        <span className="text-sm text-fg-primary">{libelle}</span>
        {aide ? <span className="text-xs text-fg-tertiary">{aide}</span> : null}
      </dt>
      <dd className="text-right text-sm font-medium text-fg-primary tabular-nums">{valeur}</dd>
    </div>
  );
}

function Carte({
  titre,
  description,
  children,
}: {
  titre: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titre}</CardTitle>
        {description ? (
          <CardDescription className="text-xs text-fg-tertiary">{description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

const QUALITES = { PRESIDENT: "Président du jury", MEMBRE: "Membre du jury" } as const;

/**
 * « Mon compte » (SPEC.md § 3.3 bis, maquette Figma « Mon compte ») : informations en lecture
 * seule, rôles et jurys ; mot de passe, application d'authentification et sessions ouvertes, avec
 * leurs actions ; apparence (thème, fiche 0018). Les données viennent de GET /moi et
 * GET /moi/sessions ; le thème, du navigateur.
 */
export function EcranMonCompte({
  moi,
  sessions,
  maintenant,
}: {
  moi: Moi;
  sessions: SessionReponse[];
  /** Instant de l'affichage (ISO), pour « aujourd’hui » et « hier » dans les sessions. */
  maintenant: string;
}) {
  const t = useTranslations("langue");
  const fuseau = moi.ecole?.fuseauHoraire;
  const double = moi.doubleAuthentification;
  const nomComplet = `${moi.prenom} ${moi.nom}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              {moi.ecole ? (
                <>
                  <BreadcrumbItem>{moi.ecole.code}</BreadcrumbItem>
                  <BreadcrumbSeparator />
                </>
              ) : null}
              <BreadcrumbItem>{nomComplet}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Mon compte</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Mon compte"
        description="Vos informations, votre mot de passe, votre application d’authentification, vos sessions ouvertes et l’apparence"
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Carte
            titre="Informations"
            description="Pour corriger votre nom ou votre adresse, adressez-vous à l’administrateur de l’école."
          >
            <dl className="flex flex-col divide-y divide-border-divider">
              <Ligne libelle="Nom" valeur={nomComplet} />
              <Ligne libelle="Adresse e-mail" valeur={moi.email} />
              <Ligne
                libelle="École"
                valeur={
                  moi.ecole
                    ? `${moi.ecole.nom} (${moi.ecole.code})`
                    : "Aucune : administrateur de la plateforme"
                }
              />
              <Ligne libelle="Compte créé" valeur={formaterDate(moi.creeLe, fuseau)} />
            </dl>
          </Carte>

          <Carte titre={t("titre")} description={t("description")}>
            <ChoixLangue />
          </Carte>

          <Carte
            titre="Rôles et périmètres"
            description="Attribués par l’administrateur de l’école. Membre et président du jury s’attribuent par délibération."
          >
            <dl className="flex flex-col divide-y divide-border-divider">
              {moi.affectations.length === 0 ? (
                <Ligne libelle="Rôles" valeur="Aucun rôle attribué" />
              ) : (
                moi.affectations.map((a, i) => (
                  <Ligne
                    key={`${a.role}-${i}`}
                    libelle={a.role}
                    aide={libellePerimetre(a)}
                    valeur={
                      a.debut
                        ? libellePeriode({ dateDebut: a.debut, dateFin: a.fin ?? null }, fuseau)
                        : ""
                    }
                  />
                ))
              )}
              {moi.jurys.length === 0 ? (
                <Ligne libelle="Jurys" valeur="Aucun en cours" />
              ) : (
                moi.jurys.map((j) => (
                  <Ligne
                    key={`${j.deliberationId}-${j.qualite}`}
                    libelle={QUALITES[j.qualite]}
                    valeur={`Délibération n° ${j.deliberationId}`}
                  />
                ))
              )}
            </dl>
          </Carte>

          <Carte titre="Apparence" description="Retenue dans ce navigateur seulement.">
            <ChoixTheme />
          </Carte>
        </div>

        <div className="flex flex-col gap-6">
          <Carte titre="Mot de passe">
            <dl className="flex flex-col">
              <Ligne
                libelle="Dernière modification"
                valeur={formaterDate(moi.motDePasseModifieLe, fuseau)}
              />
            </dl>
            <div>
              <DialogueMotDePasse />
            </div>
          </Carte>

          <Carte
            titre="Application d’authentification"
            description={
              double?.enregistreeLe
                ? "Son code à 6 chiffres vous est demandé à chaque connexion."
                : double?.exigee
                  ? `${moi.ecole?.nom ?? "Votre école"} exige une application d’authentification.`
                  : "Sans application, un code à 6 chiffres vous est envoyé par e-mail à chaque connexion."
            }
          >
            <dl className="flex flex-col">
              {double?.enregistreeLe ? (
                <Ligne
                  libelle="Application enregistrée"
                  aide="Code demandé à chaque connexion"
                  valeur={`Le ${formaterDate(double.enregistreeLe, fuseau)}`}
                />
              ) : (
                <Ligne
                  libelle="Aucune application enregistrée"
                  aide={
                    double?.exigee
                      ? "Elle vous sera demandée à votre prochaine connexion."
                      : "Code reçu par e-mail à chaque connexion"
                  }
                  valeur="—"
                />
              )}
            </dl>
            {double?.enregistreeLe ? (
              <>
                <div>
                  <DialogueApplication />
                </div>
                <p className="text-xs text-fg-tertiary">
                  Nouveau téléphone : le changement demande d’abord un code de l’application
                  actuelle. Plus d’accès à l’application : seul l’administrateur de l’école peut la
                  réinitialiser.
                </p>
              </>
            ) : (
              <>
                <div>
                  <DialogueApplication activation />
                </div>
                <p className="text-xs text-fg-tertiary">
                  Une fois l’application enregistrée, son code remplace celui reçu par e-mail.
                </p>
              </>
            )}
          </Carte>

          <Carte
            titre="Sessions ouvertes"
            description="Une session se ferme après 30 minutes d’inactivité."
          >
            <ListeSessions sessions={sessions} maintenant={maintenant} fuseau={fuseau} />
          </Carte>
        </div>
      </div>
    </div>
  );
}
