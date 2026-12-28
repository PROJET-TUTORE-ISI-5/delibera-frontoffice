"use client";

import { Smartphone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { buttonVariants } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { FieldDescription } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { ROUTES } from "@/lib/routes";

import { confirmerEnrolement, type EtatFormulaire } from "../actions";
import { etapesPremiereConnexion, grouperCle } from "../premiere-connexion";
import type { EnrolementTotp, Parcours } from "../types";
import { SaisieCode } from "./ecran-code";
import { EnTeteEcran, LienRetour } from "./elements";

/**
 * Application d'authentification à enregistrer : QR code de l'URI otpauth:// (dessiné côté
 * serveur), clé à saisir à la main et lien qui ouvre l'application sur un téléphone. Partagé par
 * l'enrôlement de la connexion et « Changer d'application » (« Mon compte »).
 */
export function NouvelleApplication({
  enrolement,
  qrCode,
}: {
  enrolement: EnrolementTotp;
  /** QR code de `enrolement.uri`, dessiné côté serveur (data URL PNG) ; absent : clé seule. */
  qrCode?: string;
}) {
  const t = useTranslations("securite.enrolement");
  const tApplication = useTranslations("securite.application");
  return (
    <div className="flex flex-col gap-4 rounded-(--radius-card) border border-border-subtle bg-bg-inset p-4 sm:flex-row sm:items-center">
      {qrCode ? (
        <div className="self-center rounded-(--radius-row) bg-bg-surface p-2 shadow-(--shadow-card)">
          <Image
            src={qrCode}
            alt={t("qrCode")}
            width={120}
            height={120}
            unoptimized
          />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {qrCode ? (
          <p className="text-sm font-semibold text-fg-primary">{t("impossibleScanner")}</p>
        ) : null}
        <p className="text-xs text-fg-tertiary">{t("saisirCle")}</p>
        <code className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 font-mono text-sm font-semibold tracking-wider break-all text-fg-primary">
          {grouperCle(enrolement.secret)}
        </code>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={enrolement.secret} label={t("copierCle")} copiedLabel={t("cleCopiee")} />
          {/* Sur un téléphone, le lien otpauth:// ouvre directement l'application installée. */}
          <a href={enrolement.uri} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <Smartphone aria-hidden />
            {tApplication("ouvrir")}
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * CU00, CU12 – étape ENROLEMENT_TOTP (maquette « Première connexion – double authentification ») :
 * l'école exige la double authentification et le compte n'a pas encore d'application. L'API donne
 * le secret et l'URI otpauth:// (POST /auth/enrolement), le premier code confirme l'enregistrement.
 */
export function EcranEnrolement({
  enrolement,
  qrCode,
  suite,
  parcours,
  ecole,
}: {
  enrolement: EnrolementTotp;
  /** QR code de `enrolement.uri`, dessiné côté serveur (data URL PNG) ; absent : clé seule. */
  qrCode?: string;
  suite: string;
  parcours: Parcours;
  ecole?: string;
}) {
  const t = useTranslations("securite");
  const [code, setCode] = useState("");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(confirmerEnrolement, {});
  const etapes = etapesPremiereConnexion(true).map((cle) => ({ title: t(`etapes.${cle}`) }));

  return (
    <div className="flex flex-col gap-6">
      {parcours === "activation" ? (
        <Stepper steps={etapes} current={1} aria-label={t("etapes.libelle")} />
      ) : null}
      <EnTeteEcran titre={t("enrolement.titre")}>
        <p>
          {t("enrolement.introduction", {
            ecole: ecole ?? "",
            aEcole: ecole ? "oui" : "non",
            qr: qrCode ? "oui" : "non",
          })}
        </p>
      </EnTeteEcran>

      <NouvelleApplication enrolement={enrolement} qrCode={qrCode} />

      <form
        action={(donnees) => {
          action(donnees);
          setCode("");
        }}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="suite" value={suite} />
        <MessageFormulaire message={etat.message} />
        <div className="flex flex-col gap-1.5">
          <SaisieCode
            libelle={t("enrolement.codeAffiche")}
            valeur={code}
            onChange={setCode}
            erreur={code.length === 0 ? etat.erreurs?.code : undefined}
            autoFocus
          />
          {etat.erreurs?.code ? null : (
            <FieldDescription>{t("enrolement.codeChange")}</FieldDescription>
          )}
        </div>
        <BoutonEnvoi className="w-full" disabled={code.length !== 6}>
          {t("enrolement.activer")}
        </BoutonEnvoi>
      </form>
      {etat.etapeExpiree ? (
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          {t("code.seReconnecter")}
        </Link>
      ) : (
        <LienRetour />
      )}
    </div>
  );
}
