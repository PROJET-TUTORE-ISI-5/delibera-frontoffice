"use client";

import { Clock, Lock, MailX, PauseCircle, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import type { Langue } from "@/i18n/langues";
import { BALISE_INTL } from "@/i18n/langues";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import type { EcranRefus, Titulaire } from "../types";
import { EnTeteEcran, LienRetour } from "./elements";

/** Variables des messages de refus : nom et école, quand on les connaît (ICU « select »). */
function variables(titulaire?: Titulaire) {
  const nom = titulaire ? `${titulaire.prenom} ${titulaire.nom}` : "";
  const ecole = titulaire?.ecole?.nom ?? "";
  return { nom, aNom: nom ? "oui" : "non", ecole, aEcole: ecole ? "oui" : "non" };
}

/** Écran dédié choisi d'après le code de l'API (le mot de passe a déjà été vérifié). */
export function EcranRefusConnexion({ ecran }: { ecran: EcranRefus }) {
  if (ecran.type === "verrouille") return <EcranCompteVerrouille {...ecran} />;
  if (ecran.type === "console-requise" || ecran.type === "console-reservee") {
    return <EcranAdresseConsole type={ecran.type} adresse={ecran.adresse} />;
  }
  return ecran.type === "desactive" ? (
    <EcranCompteDesactive titulaire={ecran.titulaire} />
  ) : (
    <EcranEcoleSuspendue titulaire={ecran.titulaire} />
  );
}

/** Bon mot de passe, compte désactivé : écran dédié, sans motif. */
export function EcranCompteDesactive({ titulaire }: { titulaire?: Titulaire }) {
  const t = useTranslations("securite.refus");
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran titre={t("desactiveTitre")} icone={<MailX />} ton="neutre">
        <p>{t("desactive", variables(titulaire))}</p>
      </EnTeteEcran>
      <p className="text-xs text-fg-tertiary">{t("desactiveAide")}</p>
      <LienRetour />
    </div>
  );
}

/** Bon mot de passe, école suspendue : écran dédié. */
export function EcranEcoleSuspendue({ titulaire }: { titulaire?: Titulaire }) {
  const t = useTranslations("securite.refus");
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran titre={t("suspenduTitre")} icone={<PauseCircle />} ton="neutre">
        <p>{t("suspendu", variables(titulaire))}</p>
      </EnTeteEcran>
      <p className="text-xs text-fg-tertiary">{t("suspenduAide")}</p>
      <LienRetour />
    </div>
  );
}

/**
 * Décision 0054 de l'API : un compte de la plateforme se connecte sur la console seule, et la
 * console n'accepte qu'eux. Lien vers la bonne adresse, quand le domaine est connu.
 */
export function EcranAdresseConsole({
  type,
  adresse,
}: {
  type: "console-requise" | "console-reservee";
  adresse?: string;
}) {
  const t = useTranslations("securite.refus");
  const requise = type === "console-requise";
  return (
    <div className="flex flex-col gap-5" data-testid={`ecran-${type}`}>
      <EnTeteEcran
        titre={t(requise ? "consoleRequiseTitre" : "consoleReserveeTitre")}
        icone={<ShieldAlert />}
        ton="neutre"
      >
        <p>{t(requise ? "consoleRequise" : "consoleReservee")}</p>
      </EnTeteEcran>
      {adresse ? (
        <a href={adresse} className={buttonVariants({ variant: "primary" })}>
          {t(requise ? "allerConsole" : "allerAdresseGenerale")}
        </a>
      ) : null}
      <LienRetour />
    </div>
  );
}

/** « 10 h 42 » (français) ou « 10:42 » (anglais) dans le fuseau de l'école. */
function heure(iso: string, fuseau: string, langue: Langue): string {
  const parties = new Intl.DateTimeFormat(BALISE_INTL[langue], {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const h = parties.find((p) => p.type === "hour")?.value ?? "";
  const m = parties.find((p) => p.type === "minute")?.value ?? "";
  return langue === "fr" ? `${h} h ${m}` : `${h}:${m}`;
}

/** Temps restant avant le déverrouillage : « 14 min 32 s ». */
export function dureeRestante(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const s = total % 60;
  return min > 0 ? `${min} min ${String(s).padStart(2, "0")} s` : `${s} s`;
}

/** 5e code faux, mot de passe déjà vérifié : compte verrouillé 15 min, un e-mail prévient. */
export function EcranCompteVerrouille({
  titulaire,
  deverrouillageA,
}: {
  titulaire?: Titulaire;
  deverrouillageA?: string;
}) {
  const t = useTranslations("securite.refus");
  const langue = useLocale();
  const fin = deverrouillageA ? new Date(deverrouillageA).getTime() : Number.NaN;
  const [maintenant, setMaintenant] = useState<number | null>(null);

  useEffect(() => {
    // L'heure n'est lue qu'après l'hydratation : pas d'écart entre le serveur et le navigateur.
    const lire = () => setMaintenant(Date.now());
    lire();
    const minuterie = setInterval(lire, 1000);
    return () => clearInterval(minuterie);
  }, []);

  const restant = Number.isNaN(fin) || maintenant === null ? null : fin - maintenant;

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("verrouilleTitre")} icone={<Lock />} ton="danger">
        <p>{t("verrouille", variables(titulaire))}</p>
      </EnTeteEcran>

      {deverrouillageA && !Number.isNaN(fin) ? (
        <div className="flex items-start gap-3 rounded-(--radius-row) bg-bg-surface px-3.5 py-3 shadow-(--shadow-card)">
          <Clock className="mt-0.5 size-4 shrink-0 text-status-danger" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-fg-primary">
              {t("nouvelleTentative", {
                heure: heure(deverrouillageA, FUSEAU_PAR_DEFAUT, langue),
              })}
            </p>
            <p className="text-xs text-fg-tertiary" aria-live="off">
              {restant === null
                ? t("deverrouillageAuto")
                : restant > 0
                  ? t("deverrouillageDans", { duree: dureeRestante(restant) })
                  : t("deverrouille")}
            </p>
          </div>
        </div>
      ) : null}

      <Alert variant="neutral" role="note">
        <AlertTitle>{t("oublieTitre")}</AlertTitle>
        <AlertDescription>{t("oublieAide")}</AlertDescription>
      </Alert>

      <Link href={ROUTES.motDePasseOublie} className={buttonVariants({ variant: "secondary" })}>
        {t("reinitialiser")}
      </Link>
      <LienRetour />
    </div>
  );
}
