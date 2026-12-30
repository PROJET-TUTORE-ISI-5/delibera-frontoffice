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
import type { TraducteurLibre } from "@/i18n/cles";
import { useFormatage } from "@/i18n/formatage";

import { CartePushWeb } from "@/modules/push/composants/carte-push-web";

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
  const t = useTranslations("securite.monCompte.page");
  const tLangue = useTranslations("langue");
  const tAcces = useTranslations("securite.acces");
  const tPush = useTranslations("pushWeb");
  const libre = useTranslations() as unknown as TraducteurLibre;
  const f = useFormatage();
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
                <BreadcrumbPage>{t("titre")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titre")}
        description={t("description")}
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Carte titre={t("informations")} description={t("informationsAide")}>
            <dl className="flex flex-col divide-y divide-border-divider">
              <Ligne libelle={t("nom")} valeur={nomComplet} />
              <Ligne libelle={t("email")} valeur={moi.email} />
              <Ligne
                libelle={t("ecole")}
                valeur={
                  moi.ecole
                    ? t("ecoleValeur", { nom: moi.ecole.nom, code: moi.ecole.code })
                    : t("aucuneEcole")
                }
              />
              <Ligne libelle={t("creeLe")} valeur={f.formaterDate(moi.creeLe, fuseau)} />
            </dl>
          </Carte>

          <Carte titre={tLangue("titre")} description={tLangue("description")}>
            <ChoixLangue />
          </Carte>

          <Carte titre={t("roles")} description={t("rolesAide")}>
            <dl className="flex flex-col divide-y divide-border-divider">
              {moi.affectations.length === 0 ? (
                <Ligne libelle={t("rolesLigne")} valeur={t("aucunRole")} />
              ) : (
                moi.affectations.map((a, i) => (
                  <Ligne
                    key={`${a.role}-${i}`}
                    libelle={a.role}
                    aide={libellePerimetre(tAcces, a)}
                    valeur={
                      a.debut
                        ? libellePeriode(
                            libre,
                            f,
                            { dateDebut: a.debut, dateFin: a.fin ?? null },
                            fuseau,
                          )
                        : ""
                    }
                  />
                ))
              )}
              {moi.jurys.length === 0 ? (
                <Ligne libelle={t("jurys")} valeur={t("aucunJury")} />
              ) : (
                moi.jurys.map((j) => (
                  <Ligne
                    key={`${j.deliberationId}-${j.qualite}`}
                    libelle={j.qualite === "PRESIDENT" ? t("president") : t("membre")}
                    valeur={t("deliberation", { id: j.deliberationId })}
                  />
                ))
              )}
            </dl>
          </Carte>

          <Carte titre={t("apparence")} description={t("apparenceAide")}>
            <ChoixTheme />
          </Carte>

          {moi.ecole ? (
            <Carte titre={tPush("titre")} description={tPush("description")}>
              <CartePushWeb compteId={moi.id} />
            </Carte>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <Carte titre={t("motDePasse")}>
            <dl className="flex flex-col">
              <Ligne
                libelle={t("derniereModification")}
                valeur={f.formaterDate(moi.motDePasseModifieLe, fuseau)}
              />
            </dl>
            <div>
              <DialogueMotDePasse />
            </div>
          </Carte>

          <Carte
            titre={t("application")}
            description={
              double?.enregistreeLe
                ? t("applicationEnregistreeAide")
                : double?.exigee
                  ? t("applicationExigee", { ecole: moi.ecole?.nom ?? t("votreEcole") })
                  : t("applicationEmail")
            }
          >
            <dl className="flex flex-col">
              {double?.enregistreeLe ? (
                <Ligne
                  libelle={t("applicationEnregistree")}
                  aide={t("codeChaqueConnexion")}
                  valeur={t("le", { date: f.formaterDate(double.enregistreeLe, fuseau) })}
                />
              ) : (
                <Ligne
                  libelle={t("aucuneApplication")}
                  aide={double?.exigee ? t("demandeeProchaine") : t("codeEmail")}
                  valeur="—"
                />
              )}
            </dl>
            {double?.enregistreeLe ? (
              <>
                <div>
                  <DialogueApplication />
                </div>
                <p className="text-xs text-fg-tertiary">{t("nouveauTelephone")}</p>
              </>
            ) : (
              <>
                <div>
                  <DialogueApplication activation />
                </div>
                <p className="text-xs text-fg-tertiary">{t("remplaceEmail")}</p>
              </>
            )}
          </Carte>

          <Carte titre={t("sessions")} description={t("sessionsAide")}>
            <ListeSessions sessions={sessions} maintenant={maintenant} fuseau={fuseau} />
          </Carte>
        </div>
      </div>
    </div>
  );
}
