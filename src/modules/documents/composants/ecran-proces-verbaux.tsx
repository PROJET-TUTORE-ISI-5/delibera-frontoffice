"use client";

import { Download, FilePlus2, FileText, PenLine, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { useFormatage } from "@/i18n/formatage";
import type { Formatage } from "@/lib/format";
import { cheminDeliberation } from "@/modules/deliberation/libelles";
import type { DeliberationVue, SituationVue } from "@/modules/deliberation/types";

import { genererPV, signerPV } from "../actions";
import { LISTES, type EtatListe, type ProcesVerbalVue } from "../types";

/**
 * Procès-verbaux d'une délibération (CU09, maquette « Procès-verbaux – documents de la
 * délibération ») : PV et ses versions, signature du président, listes par décision, aperçu.
 * Le client ne génère aucun document : il les demande à l'API et les télécharge par le relais.
 */

const LIBELLES: Record<EtatListe, string> = {
  ADMIS: "documents.ecrans.listes.ADMIS",
  SOUS_CONDITION: "documents.ecrans.listes.SOUS_CONDITION",
  AJOURNE: "documents.ecrans.listes.AJOURNE",
  BLOQUE_POUR_DETTE: "documents.ecrans.listes.BLOQUE_POUR_DETTE",
};

type T = ReturnType<typeof useTranslations<"documents.ecrans">>;

function detailListe(t: T, etat: EtatListe, situations: SituationVue[]): string {
  const n = (e: SituationVue["etatRetenu"]) => situations.filter((s) => s.etatRetenu === e).length;
  if (etat === "ADMIS") {
    const total = n("ADMIS") + n("ADMIS_APRES_RATTRAPAGE");
    const apres = n("ADMIS_APRES_RATTRAPAGE");
    return apres > 0
      ? t("nEtudiantsDontApres", { n: total, apres })
      : t("nEtudiants", { n: total });
  }
  return t(etat === "SOUS_CONDITION" ? "nEtudiantsUe" : "nEtudiants", { n: n(etat) });
}

export function EcranProcesVerbaux({
  deliberation: d,
  pvs,
  situations,
  peutGenerer,
  peutSigner,
  fuseau,
}: {
  deliberation: DeliberationVue;
  /** La plus récente d'abord. */
  pvs: ProcesVerbalVue[];
  situations: SituationVue[];
  /** PV_GENERER : générer le PV, télécharger les listes. */
  peutGenerer: boolean;
  /** Président du jury de cette délibération : enregistrer la signature. */
  peutSigner: boolean;
  fuseau: string;
}) {
  const texte = useTexte();
  const t = useTranslations("documents.ecrans");
  const { formaterDate, formaterDateHeure } = useFormatage();
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const dernier = pvs[0];
  const signable =
    peutSigner &&
    !!dernier &&
    !dernier.dateSignature &&
    !dernier.projet &&
    (d.statut === "EN_SEANCE" || d.statut === "CLOTUREE");

  function generer() {
    demarrer(async () => {
      const r = await genererPV(d.id);
      if (!r.ok) {
        toast.error(t("pvNonGenere"), { description: r.message });
        return;
      }
      toast.success(t("pvVersionGenere", { version: r.valeur.version }), {
        description: r.valeur.projet ? t("projetIlSeSigne") : r.valeur.numero,
      });
      router.refresh();
    });
  }

  function signer() {
    if (!dernier) return;
    demarrer(async () => {
      const r = await signerPV(dernier.id);
      if (!r.ok) {
        toast.error(t("signatureNonEnregistree"), { description: r.message });
        if (r.code === "MODIFICATION_CONCURRENTE") router.refresh();
        return;
      }
      toast.success(t("pvVersionSigne", { version: r.valeur.version }), {
        description: t("pvChangeraPlus"),
      });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <BandeauStatut deliberation={d} fuseau={fuseau} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <Card className="flex flex-col gap-6 p-6">
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-semibold">{t("procesVerbal")}</h2>
              <p className="text-xs text-fg-tertiary">
                {dernier
                  ? descriptionPV(t, { formaterDate, formaterDateHeure }, dernier, fuseau)
                  : t("aucunPvGenereDeliberation")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {dernier ? (
                <a
                  href={api.url(`/proces-verbaux/${dernier.id}/fichier`)}
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                  download
                >
                  <Download />
                  {t("telechargerPv")}
                </a>
              ) : null}
              {peutGenerer ? (
                <Button
                  size="sm"
                  variant={dernier ? "secondary" : "primary"}
                  onClick={generer}
                  loading={enCours}
                  disabled={d.statut === "EN_PREPARATION"}
                >
                  <FilePlus2 />
                  {dernier ? t("genererNouvelleVersion") : t("genererPv")}
                </Button>
              ) : null}
              {signable ? (
                <ConfirmButton
                  size="sm"
                  variant="secondary"
                  title={t("enregistrerSignaturePvVersion", { version: dernier.version })}
                  description={t("faireApresSignaturePlace")}
                  confirmLabel={t("enregistrerSignature")}
                  onConfirm={signer}
                >
                  <PenLine />
                  {t("enregistrerSignature")}
                </ConfirmButton>
              ) : null}
            </div>
            {d.statut === "EN_PREPARATION" && peutGenerer ? (
              <p className="text-xs text-fg-tertiary">{t("pvSeGenereApres")}</p>
            ) : null}
          </section>

          {peutGenerer ? (
            <section className="flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-semibold">{t("listesDecision")}</h2>
                <p className="text-xs text-fg-tertiary">
                  {d.statut === "CLOTUREE"
                    ? t("pdfAffichageXlsxScolarite")
                    : t("disponiblesApresClotureDeliberation")}
                </p>
              </div>
              {d.statut === "CLOTUREE" ? (
                <ul className="flex flex-col divide-y divide-border-subtle">
                  {LISTES.map((etat) => (
                    <LigneDocument
                      key={etat}
                      titre={texte(LIBELLES[etat])}
                      detail={detailListe(t, etat, situations)}
                      pdf={api.url(`/deliberations/${d.id}/listes`, { etat, format: "pdf" })}
                      xlsx={api.url(`/deliberations/${d.id}/listes`, { etat, format: "xlsx" })}
                    />
                  ))}
                  <LigneDocument
                    titre={t("toutesListes")}
                    detail={t("uneSectionParListe")}
                    pdf={api.url(`/deliberations/${d.id}/listes`, { format: "pdf" })}
                    xlsx={api.url(`/deliberations/${d.id}/listes`, { format: "xlsx" })}
                  />
                </ul>
              ) : null}
            </section>
          ) : null}

          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-semibold">{t("relevesSituation")}</h2>
              <p className="text-xs text-fg-tertiary">{t("releveEtudiantCreditsUe")}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-md bg-bg-inset">
                <Users className="size-4 text-fg-secondary" />
              </span>
              <p className="flex-1 text-sm">
                {t("nReleves", { n: situations.length })}
                <span className="block text-xs text-fg-tertiary">
                  {t("ouvrezDossierDepuisTableau")}
                </span>
              </p>
              <Link
                href={cheminDeliberation(d.id)}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("tableauBord")}
              </Link>
            </div>
          </section>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold">
            {t("apercuPvTitre", { version: dernier ? String(dernier.version) : "aucun" })}
          </h2>
          {dernier ? (
            <ApercuPdf
              key={dernier.id}
              pvId={dernier.id}
              titre={`${dernier.numero} version ${dernier.version}`}
            />
          ) : (
            <p className="rounded-md bg-bg-inset p-6 text-center text-sm text-fg-tertiary">
              {t("aucunPvAfficher")}
            </p>
          )}
          {pvs.length > 0 ? (
            <>
              <h2 className="text-sm font-semibold">{t("versionsPv")}</h2>
              <Timeline>
                {pvs.flatMap((pv) => [
                  ...(pv.dateSignature
                    ? [
                        <TimelineItem
                          key={`${pv.id}-s`}
                          tone="success"
                          title={t("versionSignee", { version: pv.version })}
                          time={formaterDateHeure(`${pv.dateSignature}Z`, fuseau)}
                        >
                          <p className="text-xs text-fg-tertiary">
                            Signataire : {pv.signePar ?? "—"}
                          </p>
                        </TimelineItem>,
                      ]
                    : []),
                  <TimelineItem
                    key={`${pv.id}-g`}
                    tone={pv.projet ? "neutral" : "brand"}
                    title={t("versionGenereeTitre", {
                      version: pv.version,
                      projet: pv.projet ? "oui" : "non",
                    })}
                    time={formaterDateHeure(`${pv.dateGeneration}Z`, fuseau)}
                  >
                    <p className="text-xs text-fg-tertiary">
                      {pv.generePar ? t("par", { generePar: pv.generePar }) : ""}
                      <a
                        href={api.url(`/proces-verbaux/${pv.id}/fichier`)}
                        className="text-brand-blue hover:underline"
                        download
                      >
                        PDF
                      </a>
                      <span
                        className="block font-mono break-all"
                        title={t("empreinteSha256Fichier")}
                      >
                        SHA-256 {pv.empreinteSha256.slice(0, 16)}…
                      </span>
                    </p>
                  </TimelineItem>,
                ])}
              </Timeline>
            </>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

function descriptionPV(
  t: T,
  f: Pick<Formatage, "formaterDate" | "formaterDateHeure">,
  pv: ProcesVerbalVue,
  fuseau: string,
): string {
  const generation = t("versionGeneree", {
    version: pv.version,
    formaterDateHeure: f.formaterDateHeure(`${pv.dateGeneration}Z`, fuseau),
  });
  if (pv.dateSignature) {
    return t("signeeLe", {
      generation,
      date: f.formaterDate(`${pv.dateSignature}Z`, fuseau),
      par: pv.signePar ?? "aucun",
    });
  }
  return pv.projet ? t("projetGenereHorsSeance", { generation }) : t("nonSignee", { generation });
}

function BandeauStatut({
  deliberation: d,
  fuseau,
}: {
  deliberation: DeliberationVue;
  fuseau: string;
}) {
  const t = useTranslations("documents.ecrans");
  const { formaterDate } = useFormatage();
  if (d.statut === "CLOTUREE") {
    return (
      <Alert variant={d.datePublication ? "success" : "info"}>
        <AlertTitle>
          {t("deliberationCloturee")}
          {d.dateCloture
            ? t("cloutureLe", { date: formaterDate(`${d.dateCloture}Z`, fuseau) })
            : ""}
          {d.datePublication ? t("publiee", { date: formaterDate(d.datePublication, fuseau) }) : ""}
        </AlertTitle>
        <AlertDescription>{t("documentsDefinitifsReouvertureDemandera")}</AlertDescription>
      </Alert>
    );
  }
  if (d.statut === "EN_SEANCE") {
    return (
      <Alert variant="info">
        <AlertTitle>{t("seanceOuverte")}</AlertTitle>
        <AlertDescription>{t("pvGenerePendantSeance")}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="warning">
      <AlertTitle>
        {d.statut === "ROUVERTE" ? t("deliberationRouverte") : t("deliberationNonCloturee")}
      </AlertTitle>
      <AlertDescription>{t("pvGenereMaintenantProjet")}</AlertDescription>
    </Alert>
  );
}

function LigneDocument({
  titre,
  detail,
  pdf,
  xlsx,
}: {
  titre: string;
  detail: string;
  pdf: string;
  xlsx: string;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex size-9 items-center justify-center rounded-md bg-bg-inset">
        <FileText className="size-4 text-fg-secondary" />
      </span>
      <p className="flex-1 text-sm">
        {titre}
        <span className="block text-xs text-fg-tertiary">{detail}</span>
      </p>
      <a
        href={pdf}
        download
        className={buttonVariants({ variant: "ghost", size: "sm" })}
        aria-label={`${titre} en PDF`}
      >
        <Download />
        PDF
      </a>
      <a
        href={xlsx}
        download
        className={buttonVariants({ variant: "ghost", size: "sm" })}
        aria-label={`${titre} en XLSX`}
      >
        <Download />
        XLSX
      </a>
    </li>
  );
}

/**
 * Aperçu du PDF : récupéré par le relais puis affiché depuis une adresse `blob:` locale, ce qui
 * laisse intact l'en-tête X-Frame-Options: DENY du client web.
 */
function ApercuPdf({ pvId, titre }: { pvId: number; titre: string }) {
  const t = useTranslations("documents.ecrans");
  const [adresse, setAdresse] = useState<string>();
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let annule = false;
    let url: string | undefined;
    api
      .get<Blob>(`/proces-verbaux/${pvId}/fichier`)
      .then((fichier) => {
        if (annule) return;
        // Réponse vide (204, extension de téléchargement qui capture le fichier) : pas d'aperçu.
        if (!(fichier instanceof Blob) || fichier.size === 0) {
          setErreur(true);
          return;
        }
        url = URL.createObjectURL(new Blob([fichier], { type: "application/pdf" }));
        setAdresse(url);
      })
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [pvId]);

  if (erreur) {
    return (
      <Alert variant="warning">
        <AlertDescription>{t("apercuIndisponibleDansNavigateur")}</AlertDescription>
      </Alert>
    );
  }
  return adresse ? (
    <iframe
      src={adresse}
      title={t("apercuPv", { titre })}
      className="h-[560px] w-full rounded-md border border-border-subtle"
    />
  ) : (
    <div className="flex h-[560px] items-center justify-center rounded-md bg-bg-inset text-sm text-fg-tertiary">
      {t("chargementApercu")}
    </div>
  );
}
