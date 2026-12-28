"use client";

import { Pencil, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";
import { useFormatage } from "@/i18n/formatage";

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

/**
 * CU15 – Fiche d'une école (maquette « Console – fiche d'une école ») : bandeau de suspension,
 * informations, administrateur initial, utilisation et historique. Des volumes seulement : ni
 * note, ni décision, ni identité d'étudiant (BNF13).
 */
export function FicheEcole({ fiche }: { fiche: Fiche }) {
  const texte = useTexte();
  const { formaterDate, formaterDateHeure } = useFormatage();
  const t = useTranslations("ecoles.ecrans");
  const langue = useLocale();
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
                  <Link href={ROUTES.plateforme}>{t("plateforme")}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={ROUTES.ecoles}>{t("ecolesClientes")}</Link>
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
              {texte(STATUT_ECOLE[ecole.statut].libelle)}
            </Badge>
          </span>
        }
        description={`Code ${ecole.code} · sigle ${ecole.sigle} · cliente depuis le ${formaterDate(ecole.dateAdhesion, "UTC")}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialogue("modifier")}>
              <Pencil aria-hidden />
              {t("modifier")}
            </Button>
            {ecole.statut === "ACTIVE" ? (
              <Button variant="destructive" onClick={() => setDialogue("suspendre")}>
                {t("suspendreEcole")}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setDialogue("reactiver")}>
                <RefreshCw aria-hidden />
                {t("reactiverEcole")}
              </Button>
            )}
          </>
        }
      />

      {ecole.statut === "SUSPENDUE" ? (
        <Alert variant="warning" role="note">
          <AlertTitle>
            {suspension
              ? t("suspendueDepuis", { date: formaterDate(suspension.date, fuseau) })
              : t("ecoleSuspendue2")}
          </AlertTitle>
          <AlertDescription>
            {suspension?.motif ? t("motif3", { motif: suspension.motif }) : null}
            {utilisation.comptes.total > 0
              ? t("comptesBloques", { n: utilisation.comptes.total })
              : t("sesDonneesConservees")}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("informations")}</CardTitle>
              <CardDescription>{t("informationsDetail")}</CardDescription>
            </CardHeader>
            <CardContent>
              <List>
                <ListItem
                  label={t("code")}
                  description={t("uniquePlateformeNonModifiable")}
                  value={ecole.code}
                />
                <ListItem label={t("sigle")} value={ecole.sigle} />
                <ListItem label={t("nom")} value={ecole.nom} />
                <li className="py-3">
                  <label
                    htmlFor="fiche-logo"
                    className="mb-2 block text-sm font-medium text-fg-primary"
                  >
                    {t("logo")}
                  </label>
                  <ChampLogo
                    id="fiche-logo"
                    ecoleId={ecole.id}
                    logo={ecole.logo ?? false}
                    sigle={ecole.sigle}
                  />
                </li>
                <ListItem label={t("fuseauHoraire")} value={ecole.fuseauHoraire} />
                <ListItem
                  label={t("doubleAuthentification")}
                  value={ecole.doubleAuthentification ? t("exigee") : t("nonExigee")}
                />
                <ListItem
                  label={t("dateAdhesion")}
                  value={formaterDate(ecole.dateAdhesion, "UTC")}
                />
              </List>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("administrateurEcole")}</CardTitle>
              <CardDescription>{t("premierCompteCreeAvec")}</CardDescription>
            </CardHeader>
            <CardContent>
              {administrateur ? (
                <List>
                  <ListItem
                    label={`${administrateur.prenom} ${administrateur.nom}`}
                    description={administrateur.email}
                    value={texte(STATUT_COMPTE[administrateur.statut] ?? administrateur.statut)}
                  />
                  <ListItem
                    label={t("derniereConnexion")}
                    value={
                      administrateur.derniereConnexion
                        ? formaterDateHeure(administrateur.derniereConnexion, fuseau)
                        : t("jamais")
                    }
                  />
                  <ListItem
                    label={t("applicationAuthentification")}
                    value={
                      administrateur.applicationEnregistree ? t("enregistree") : t("nonEnregistree")
                    }
                  />
                </List>
              ) : (
                <p className="text-sm text-fg-tertiary">{t("aucunCompteEcole")}</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("utilisation")}</CardTitle>
              <CardDescription>{t("volumesSeulementSansDonnee")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <List>
                <ListItem
                  label={t("comptes")}
                  description={texte(detailComptes(utilisation.comptes))}
                  value={utilisation.comptes.total}
                />
                <ListItem
                  label={t("connexionsReussies")}
                  description={t("t30DerniersJours")}
                  value={utilisation.connexions30Jours}
                />
                <ListItem
                  label={t("deliberations")}
                  description={t("tousStatuts")}
                  value={deliberations}
                />
                <ListItem
                  label={t("documentsStockes")}
                  description={t("pvListesReleves")}
                  value={formaterVolume(utilisation.volumeDocumentsOctets, langue)}
                />
              </List>
              {utilisation.sourcesEnAttente.length > 0 ? (
                <p className="text-xs text-fg-tertiary">
                  {t("sourcesEnAttente", { sources: utilisation.sourcesEnAttente.join(", ") })}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("historiqueEcole")}</CardTitle>
              <CardDescription>{t("actionsPlateformePlusRecente")}</CardDescription>
            </CardHeader>
            <CardContent>
              {historique.length > 0 ? (
                <Timeline aria-label={t("historiqueEcole")}>
                  {historique.map((h, i) => {
                    const { libelle, ton } = actionEcole(h.action);
                    return (
                      <TimelineItem
                        key={`${h.action}-${h.date}-${i}`}
                        tone={ton}
                        title={texte(libelle)}
                        time={formaterDate(h.date, fuseau)}
                      >
                        {h.resume ? <p>{h.resume}</p> : null}
                        {h.motif ? <p>{t("motif2", { motif: h.motif })}</p> : null}
                      </TimelineItem>
                    );
                  })}
                </Timeline>
              ) : (
                <p className="text-sm text-fg-tertiary">{t("aucuneActionEnregistree")}</p>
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
