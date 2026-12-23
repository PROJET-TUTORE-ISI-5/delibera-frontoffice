"use client";

import { Pencil, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { List, ListItem } from "@/components/ui/list-item";
import { PageHeader } from "@/components/ui/page-header";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { formaterDate, formaterDateHeure } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import {
  actionEcole,
  derniereSuspension,
  detailComptes,
  formaterVolume,
  STATUT_COMPTE,
  STATUT_ECOLE,
} from "../libelles";
import type { FicheEcole as Fiche } from "../types";
import { ChampLogo } from "./champ-logo";
import { DialogueModificationEcole } from "./dialogue-modification-ecole";
import { DialogueReactivation } from "./dialogue-reactivation";
import { DialogueSuspension } from "./dialogue-suspension";

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/**
 * CU15 – Fiche d'une école (maquette « Console – fiche d'une école ») : bandeau de suspension,
 * informations, administrateur initial, utilisation et historique. Des volumes seulement : ni
 * note, ni décision, ni identité d'étudiant (BNF13).
 */
export function FicheEcole({ fiche }: { fiche: Fiche }) {
  const { ecole, administrateur, utilisation, historique } = fiche;
  const [dialogue, setDialogue] = useState<"modifier" | "suspendre" | "reactiver" | null>(null);
  const fermer = () => setDialogue(null);
  const fuseau = ecole.fuseauHoraire;
  const suspension = ecole.statut === "SUSPENDUE" ? derniereSuspension(historique) : undefined;
  const deliberations = Object.values(utilisation.deliberationsParStatut).reduce(
    (total, n) => total + n,
    0,
  );

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.plateforme}>Plateforme</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.ecoles}>Écoles clientes</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{ecole.nom}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {ecole.nom}
            <Badge variant={STATUT_ECOLE[ecole.statut].variante}>
              {STATUT_ECOLE[ecole.statut].libelle}
            </Badge>
          </span>
        }
        description={`Code ${ecole.code} · sigle ${ecole.sigle} · cliente depuis le ${formaterDate(ecole.dateAdhesion, "UTC")}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialogue("modifier")}>
              <Pencil aria-hidden />
              Modifier
            </Button>
            {ecole.statut === "ACTIVE" ? (
              <Button variant="destructive" onClick={() => setDialogue("suspendre")}>
                Suspendre l’école
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setDialogue("reactiver")}>
                <RefreshCw aria-hidden />
                Réactiver l’école
              </Button>
            )}
          </>
        }
      />

      {ecole.statut === "SUSPENDUE" ? (
        <Alert variant="warning" role="note">
          <AlertTitle>
            {suspension
              ? `Suspendue depuis le ${formaterDate(suspension.date, fuseau)}`
              : "École suspendue"}
          </AlertTitle>
          <AlertDescription>
            {suspension?.motif ? `Motif : ${suspension.motif} ` : null}
            {utilisation.comptes.total > 0
              ? `Ses ${pluriel(utilisation.comptes.total, "compte")} ne peuvent plus se connecter ; ses données sont conservées.`
              : "Ses données sont conservées."}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Informations</CardTitle>
              <CardDescription>
                Fixées à la création ; l’administrateur de l’école modifie ensuite le nom, le sigle,
                le fuseau et la double authentification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <List>
                <ListItem
                  label="Code"
                  description="Unique sur la plateforme, non modifiable"
                  value={ecole.code}
                />
                <ListItem label="Sigle" value={ecole.sigle} />
                <ListItem label="Nom" value={ecole.nom} />
                <li className="py-3">
                  <label
                    htmlFor="fiche-logo"
                    className="mb-2 block text-sm font-medium text-fg-primary"
                  >
                    Logo
                  </label>
                  <ChampLogo
                    id="fiche-logo"
                    ecoleId={ecole.id}
                    logo={ecole.logo ?? false}
                    sigle={ecole.sigle}
                  />
                </li>
                <ListItem label="Fuseau horaire" value={ecole.fuseauHoraire} />
                <ListItem
                  label="Double authentification"
                  value={ecole.doubleAuthentification ? "Exigée" : "Non exigée"}
                />
                <ListItem label="Date d’adhésion" value={formaterDate(ecole.dateAdhesion, "UTC")} />
              </List>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Administrateur de l’école</CardTitle>
              <CardDescription>Premier compte, créé avec l’école.</CardDescription>
            </CardHeader>
            <CardContent>
              {administrateur ? (
                <List>
                  <ListItem
                    label={`${administrateur.prenom} ${administrateur.nom}`}
                    description={administrateur.email}
                    value={STATUT_COMPTE[administrateur.statut] ?? administrateur.statut}
                  />
                  <ListItem
                    label="Dernière connexion"
                    value={
                      administrateur.derniereConnexion
                        ? formaterDateHeure(administrateur.derniereConnexion, fuseau)
                        : "Jamais"
                    }
                  />
                  <ListItem
                    label="Application d’authentification"
                    value={
                      administrateur.applicationEnregistree ? "Enregistrée" : "Non enregistrée"
                    }
                  />
                </List>
              ) : (
                <p className="text-sm text-fg-tertiary">Aucun compte pour cette école.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Utilisation</CardTitle>
              <CardDescription>Volumes seulement, sans donnée académique.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <List>
                <ListItem
                  label="Comptes"
                  description={detailComptes(utilisation.comptes)}
                  value={utilisation.comptes.total}
                />
                <ListItem
                  label="Connexions réussies"
                  description="sur les 30 derniers jours"
                  value={utilisation.connexions30Jours}
                />
                <ListItem label="Délibérations" description="tous statuts" value={deliberations} />
                <ListItem
                  label="Documents stockés"
                  description="PV, listes et relevés"
                  value={formaterVolume(utilisation.volumeDocumentsOctets)}
                />
              </List>
              {utilisation.sourcesEnAttente.length > 0 ? (
                <p className="text-xs text-fg-tertiary">
                  Pas encore disponibles, comptés à 0 : {utilisation.sourcesEnAttente.join(", ")}.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Historique de l’école</CardTitle>
              <CardDescription>Actions de la plateforme, de la plus récente.</CardDescription>
            </CardHeader>
            <CardContent>
              {historique.length > 0 ? (
                <Timeline aria-label="Historique de l’école">
                  {historique.map((h, i) => {
                    const { libelle, ton } = actionEcole(h.action);
                    return (
                      <TimelineItem
                        key={`${h.action}-${h.date}-${i}`}
                        tone={ton}
                        title={libelle}
                        time={formaterDate(h.date, fuseau)}
                      >
                        {h.resume ? <p>{h.resume}</p> : null}
                        {h.motif ? <p>Motif : {h.motif}</p> : null}
                      </TimelineItem>
                    );
                  })}
                </Timeline>
              ) : (
                <p className="text-sm text-fg-tertiary">Aucune action enregistrée.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {dialogue === "modifier" ? (
        <DialogueModificationEcole ecole={ecole} onFermer={fermer} />
      ) : null}
      {dialogue === "suspendre" ? <DialogueSuspension ecole={ecole} onFermer={fermer} /> : null}
      {dialogue === "reactiver" ? <DialogueReactivation ecole={ecole} onFermer={fermer} /> : null}
    </>
  );
}
