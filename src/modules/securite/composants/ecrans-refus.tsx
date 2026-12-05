"use client";

import { Clock, Lock, MailX, PauseCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import type { EcranRefus, Titulaire } from "../types";
import { EnTeteEcran, LienRetour } from "./elements";

function nomDe(titulaire?: Titulaire): string | undefined {
  return titulaire ? `${titulaire.prenom} ${titulaire.nom}` : undefined;
}

/** Écran dédié choisi d'après le code de l'API (le mot de passe a déjà été vérifié). */
export function EcranRefusConnexion({ ecran }: { ecran: EcranRefus }) {
  if (ecran.type === "verrouille") return <EcranCompteVerrouille {...ecran} />;
  return ecran.type === "desactive" ? (
    <EcranCompteDesactive titulaire={ecran.titulaire} />
  ) : (
    <EcranEcoleSuspendue titulaire={ecran.titulaire} />
  );
}

/** Bon mot de passe, compte désactivé : écran dédié, sans motif. */
export function EcranCompteDesactive({ titulaire }: { titulaire?: Titulaire }) {
  const nom = nomDe(titulaire);
  const ecole = titulaire?.ecole?.nom;
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran titre="Compte désactivé" icone={<MailX />} ton="neutre">
        <p>
          {nom ? `Le compte de ${nom}` : "Ce compte"} a été désactivé par l’administrateur{" "}
          {ecole ? `de ${ecole}` : "de votre école"}.
        </p>
      </EnTeteEcran>
      <p className="text-xs text-fg-tertiary">
        Si vous pensez qu’il s’agit d’une erreur, contactez l’administrateur de votre école : lui
        seul peut réactiver le compte.
      </p>
      <LienRetour />
    </div>
  );
}

/** Bon mot de passe, école suspendue : écran dédié. */
export function EcranEcoleSuspendue({ titulaire }: { titulaire?: Titulaire }) {
  const nom = nomDe(titulaire);
  const ecole = titulaire?.ecole?.nom;
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran titre="Accès de l’école suspendu" icone={<PauseCircle />} ton="neutre">
        <p>
          {nom ? `Le compte de ${nom} est rattaché à ` : "Votre compte est rattaché à "}
          {ecole ?? "une école"}, dont l’accès à Délibéra est suspendu pour le moment.
        </p>
      </EnTeteEcran>
      <p className="text-xs text-fg-tertiary">
        Votre compte et vos données sont conservés. Pour en savoir plus, contactez l’administration
        de votre école.
      </p>
      <LienRetour />
    </div>
  );
}

/** « 10 h 42 » dans le fuseau de l'école. */
function heure(iso: string, fuseau: string): string {
  const parties = new Intl.DateTimeFormat("fr-FR", {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const h = parties.find((p) => p.type === "hour")?.value ?? "";
  const m = parties.find((p) => p.type === "minute")?.value ?? "";
  return `${h} h ${m}`;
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
  const nom = nomDe(titulaire);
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
      <EnTeteEcran titre="Compte verrouillé" icone={<Lock />} ton="danger">
        <p>
          Code incorrect pour la 5e fois : par sécurité, {nom ? `le compte de ${nom}` : "le compte"}{" "}
          est verrouillé pendant 15 minutes. Un e-mail vous a été envoyé.
        </p>
      </EnTeteEcran>

      {deverrouillageA && !Number.isNaN(fin) ? (
        <div className="flex items-start gap-3 rounded-(--radius-row) bg-bg-surface px-3.5 py-3 shadow-(--shadow-card)">
          <Clock className="mt-0.5 size-4 shrink-0 text-status-danger" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-fg-primary">
              Nouvelle tentative possible à {heure(deverrouillageA, FUSEAU_PAR_DEFAUT)}
            </p>
            <p className="text-xs text-fg-tertiary" aria-live="off">
              {restant === null
                ? "Le compte se déverrouille tout seul"
                : restant > 0
                  ? `Dans ${dureeRestante(restant)} · le compte se déverrouille tout seul`
                  : "Le compte est de nouveau accessible."}
            </p>
          </div>
        </div>
      ) : null}

      <Alert variant="neutral" role="note">
        <AlertTitle>Mot de passe oublié ?</AlertTitle>
        <AlertDescription>
          Vous pouvez déjà demander un lien de réinitialisation. Le verrouillage reste actif jusqu’à
          la fin des 15 minutes.
        </AlertDescription>
      </Alert>

      <Link href={ROUTES.motDePasseOublie} className={buttonVariants({ variant: "secondary" })}>
        Réinitialiser mon mot de passe
      </Link>
      <LienRetour />
    </div>
  );
}
