"use client";

import { Download, FilePlus2, FileText, PenLine, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { formaterDate, formaterDateHeure } from "@/lib/format";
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
  ADMIS: "Admis",
  SOUS_CONDITION: "Admis sous condition",
  AJOURNE: "Ajournés",
  BLOQUE_POUR_DETTE: "Bloqués pour dette",
};

function detailListe(etat: EtatListe, situations: SituationVue[]): string {
  const n = (e: SituationVue["etatRetenu"]) => situations.filter((s) => s.etatRetenu === e).length;
  if (etat === "ADMIS") {
    const total = n("ADMIS") + n("ADMIS_APRES_RATTRAPAGE");
    const apres = n("ADMIS_APRES_RATTRAPAGE");
    return `${total} étudiant(s)${apres > 0 ? `, dont ${apres} après rattrapage` : ""}`;
  }
  return `${n(etat)} étudiant(s)${etat === "SOUS_CONDITION" ? " · UE exigées" : ""}`;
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
        toast.error("PV non généré", { description: r.message });
        return;
      }
      toast.success(`PV version ${r.valeur.version} généré`, {
        description: r.valeur.projet ? "Projet : il ne se signe pas." : r.valeur.numero,
      });
      router.refresh();
    });
  }

  function signer() {
    if (!dernier) return;
    demarrer(async () => {
      const r = await signerPV(dernier.id);
      if (!r.ok) {
        toast.error("Signature non enregistrée", { description: r.message });
        if (r.code === "MODIFICATION_CONCURRENTE") router.refresh();
        return;
      }
      toast.success(`PV version ${r.valeur.version} signé`, {
        description: "Ce PV ne changera plus.",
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
              <h2 className="text-sm font-semibold">Procès-verbal</h2>
              <p className="text-xs text-fg-tertiary">
                {dernier
                  ? descriptionPV(dernier, fuseau)
                  : "Aucun PV généré pour cette délibération."}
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
                  Télécharger le PV (PDF)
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
                  {dernier ? "Générer une nouvelle version" : "Générer le PV"}
                </Button>
              ) : null}
              {signable ? (
                <ConfirmButton
                  size="sm"
                  variant="secondary"
                  title={`Enregistrer la signature du PV version ${dernier.version} ?`}
                  description="À faire après la signature sur place. Un PV signé ne change plus ; une correction produira une nouvelle version."
                  confirmLabel="Enregistrer la signature"
                  onConfirm={signer}
                >
                  <PenLine />
                  Enregistrer la signature
                </ConfirmButton>
              ) : null}
            </div>
            {d.statut === "EN_PREPARATION" && peutGenerer ? (
              <p className="text-xs text-fg-tertiary">Le PV se génère après la pré-délibération.</p>
            ) : null}
          </section>

          {peutGenerer ? (
            <section className="flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-semibold">Listes par décision</h2>
                <p className="text-xs text-fg-tertiary">
                  {d.statut === "CLOTUREE"
                    ? "PDF pour l’affichage, XLSX pour la scolarité. Les admis après rattrapage figurent avec les admis."
                    : "Disponibles après la clôture de la délibération."}
                </p>
              </div>
              {d.statut === "CLOTUREE" ? (
                <ul className="flex flex-col divide-y divide-border-subtle">
                  {LISTES.map((etat) => (
                    <LigneDocument
                      key={etat}
                      titre={LIBELLES[etat]}
                      detail={detailListe(etat, situations)}
                      pdf={api.url(`/deliberations/${d.id}/listes`, { etat, format: "pdf" })}
                      xlsx={api.url(`/deliberations/${d.id}/listes`, { etat, format: "xlsx" })}
                    />
                  ))}
                  <LigneDocument
                    titre="Toutes les listes"
                    detail="Une section, ou une feuille XLSX, par liste"
                    pdf={api.url(`/deliberations/${d.id}/listes`, { format: "pdf" })}
                    xlsx={api.url(`/deliberations/${d.id}/listes`, { format: "xlsx" })}
                  />
                </ul>
              ) : null}
            </section>
          ) : null}

          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-semibold">Relevés de situation</h2>
              <p className="text-xs text-fg-tertiary">
                Un relevé par étudiant (crédits, UE, dettes et décision), depuis son dossier.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-md bg-bg-inset">
                <Users className="size-4 text-fg-secondary" />
              </span>
              <p className="flex-1 text-sm">
                {situations.length} relevé(s) de situation
                <span className="block text-xs text-fg-tertiary">
                  Ouvrez un dossier depuis le tableau de bord, puis « Relevé (PDF) ».
                </span>
              </p>
              <Link
                href={cheminDeliberation(d.id)}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Tableau de bord
              </Link>
            </div>
          </section>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold">
            Aperçu du PV{dernier ? ` · version ${dernier.version}` : ""}
          </h2>
          {dernier ? (
            <ApercuPdf
              key={dernier.id}
              pvId={dernier.id}
              titre={`${dernier.numero} version ${dernier.version}`}
            />
          ) : (
            <p className="rounded-md bg-bg-inset p-6 text-center text-sm text-fg-tertiary">
              Aucun PV à afficher.
            </p>
          )}
          {pvs.length > 0 ? (
            <>
              <h2 className="text-sm font-semibold">Versions du PV</h2>
              <Timeline>
                {pvs.flatMap((pv) => [
                  ...(pv.dateSignature
                    ? [
                        <TimelineItem
                          key={`${pv.id}-s`}
                          tone="success"
                          title={`Version ${pv.version} signée`}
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
                    title={`Version ${pv.version} générée${pv.projet ? " (projet)" : ""}`}
                    time={formaterDateHeure(`${pv.dateGeneration}Z`, fuseau)}
                  >
                    <p className="text-xs text-fg-tertiary">
                      {pv.generePar ? `Par ${pv.generePar} · ` : ""}
                      <a
                        href={api.url(`/proces-verbaux/${pv.id}/fichier`)}
                        className="text-brand-blue hover:underline"
                        download
                      >
                        PDF
                      </a>
                      <span
                        className="block font-mono break-all"
                        title="Empreinte SHA-256 du fichier"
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

function descriptionPV(pv: ProcesVerbalVue, fuseau: string): string {
  const generation = `Version ${pv.version} générée le ${formaterDateHeure(`${pv.dateGeneration}Z`, fuseau)}`;
  if (pv.dateSignature) {
    return `${generation} et signée le ${formaterDate(`${pv.dateSignature}Z`, fuseau)}${pv.signePar ? ` par ${pv.signePar}` : ""}.`;
  }
  return pv.projet
    ? `${generation} · projet : généré hors séance, il ne se signe pas.`
    : `${generation} · non signée.`;
}

function BandeauStatut({
  deliberation: d,
  fuseau,
}: {
  deliberation: DeliberationVue;
  fuseau: string;
}) {
  if (d.statut === "CLOTUREE") {
    return (
      <Alert variant={d.datePublication ? "success" : "info"}>
        <AlertTitle>
          Délibération clôturée
          {d.dateCloture ? ` le ${formaterDate(`${d.dateCloture}Z`, fuseau)}` : ""}
          {d.datePublication ? ` et publiée le ${formaterDate(d.datePublication, fuseau)}` : ""}
        </AlertTitle>
        <AlertDescription>
          Les documents sont définitifs. Une réouverture demandera une nouvelle version du PV et de
          nouvelles listes.
        </AlertDescription>
      </Alert>
    );
  }
  if (d.statut === "EN_SEANCE") {
    return (
      <Alert variant="info">
        <AlertTitle>Séance ouverte</AlertTitle>
        <AlertDescription>
          Un PV généré pendant la séance peut être signé par le président si les résultats ne
          changent plus. Les listes viendront après la clôture.
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="warning">
      <AlertTitle>
        {d.statut === "ROUVERTE" ? "Délibération rouverte" : "Délibération non clôturée"}
      </AlertTitle>
      <AlertDescription>
        Un PV généré maintenant est un projet : il ne se signe pas. Le PV définitif se génère
        pendant la séance ou après la clôture.
      </AlertDescription>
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
        <AlertDescription>
          Aperçu indisponible dans ce navigateur. Téléchargez le PDF.
        </AlertDescription>
      </Alert>
    );
  }
  return adresse ? (
    <iframe
      src={adresse}
      title={`Aperçu du PV ${titre}`}
      className="h-[560px] w-full rounded-md border border-border-subtle"
    />
  ) : (
    <div className="flex h-[560px] items-center justify-center rounded-md bg-bg-inset text-sm text-fg-tertiary">
      Chargement de l’aperçu…
    </div>
  );
}
