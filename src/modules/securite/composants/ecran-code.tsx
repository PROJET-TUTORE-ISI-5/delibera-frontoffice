"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { ROUTES } from "@/lib/routes";

import { changerDeCompte, renvoyerCode, verifierCode, type EtatFormulaire } from "../actions";
import { initiales, type Titulaire } from "../types";
import { EcranRefusConnexion } from "./ecrans-refus";
import { EnTeteEcran } from "./elements";

/** Saisie d'un code à 6 chiffres en deux groupes de trois (maquettes « Double authentification »). */
export function SaisieCode({
  valeur,
  onChange,
  erreur,
  libelle,
  autoFocus,
}: {
  valeur: string;
  onChange: (code: string) => void;
  erreur?: string;
  libelle: string;
  autoFocus?: boolean;
}) {
  const invalide = Boolean(erreur);
  const classeCase = invalide ? "border-status-danger ring-3 ring-status-danger/20" : undefined;
  return (
    <div className="flex flex-col gap-2" data-invalid={invalide || undefined}>
      <FieldLabel htmlFor="code-verification">{libelle}</FieldLabel>
      <InputOTP
        id="code-verification"
        maxLength={6}
        value={valeur}
        onChange={(code) => onChange(code.replace(/\D/g, ""))}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-invalid={invalide || undefined}
        aria-describedby={invalide ? "code-erreur" : undefined}
        autoFocus={autoFocus}
      >
        <InputOTPGroup>
          {[0, 1, 2].map((i) => (
            <InputOTPSlot key={i} index={i} className={classeCase} />
          ))}
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          {[3, 4, 5].map((i) => (
            <InputOTPSlot key={i} index={i} className={classeCase} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <FieldError id="code-erreur">{erreur}</FieldError>
    </div>
  );
}

/** Rappel de la personne qui se connecte, avec « Changer » pour repartir de zéro. */
function CarteTitulaire({ titulaire }: { titulaire: Titulaire }) {
  return (
    <div className="flex items-center gap-3 rounded-(--radius-row) bg-bg-surface px-3 py-2.5 shadow-(--shadow-card)">
      <Avatar>
        <AvatarFallback>{initiales(titulaire.prenom, titulaire.nom)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg-primary">
          {titulaire.prenom} {titulaire.nom}
        </p>
        <p className="truncate text-xs text-fg-tertiary">{titulaire.email}</p>
      </div>
      {titulaire.ecole ? (
        <Badge variant="blue" title={titulaire.ecole.nom}>
          {titulaire.ecole.code}
        </Badge>
      ) : null}
      <form action={changerDeCompte}>
        <Button type="submit" variant="ghost" size="sm" aria-label="Changer de compte">
          Changer
        </Button>
      </form>
    </div>
  );
}

/** Délai avant de pouvoir demander un nouveau code par e-mail (décision 0038 de l'API). */
export const DELAI_RENVOI_CODE_S = 45;

/** « Renvoyer le code (45 s) » : désactivé pendant le compte à rebours, relancé à chaque envoi. */
function RenvoiCode({ suite }: { suite: string }) {
  const [etat, action, envoi] = useActionState<EtatFormulaire, FormData>(renvoyerCode, {});
  const [attente, setAttente] = useState(DELAI_RENVOI_CODE_S);
  const [dernierEtat, setDernierEtat] = useState(etat);
  // Nouveau code envoyé : le compte à rebours repart (ajustement pendant le rendu).
  if (etat !== dernierEtat) {
    setDernierEtat(etat);
    if (etat.succes) setAttente(DELAI_RENVOI_CODE_S);
  }

  useEffect(() => {
    if (attente <= 0) return;
    const minuterie = setTimeout(() => setAttente((s) => s - 1), 1000);
    return () => clearTimeout(minuterie);
  }, [attente]);

  if (etat.ecran) return <EcranRefusConnexion ecran={etat.ecran} />;
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="suite" value={suite} />
      <MessageFormulaire message={etat.message} succes={etat.succes} />
      <Button type="submit" variant="secondary" disabled={attente > 0 || envoi}>
        {attente > 0 ? `Renvoyer le code (${attente} s)` : "Renvoyer le code"}
      </Button>
    </form>
  );
}

/**
 * CU00 – second facteur (maquettes « Double authentification – code », « – code incorrect »,
 * « Compte verrouillé ») : code de l'application, ou code reçu par e-mail pour un compte sans
 * application (`parEmail`, décision 0038). `suite` et `titulaire` sont lus par la page.
 */
export function EcranCode({
  suite,
  titulaire,
  parEmail = false,
}: {
  suite: string;
  titulaire?: Titulaire;
  parEmail?: boolean;
}) {
  const [code, setCode] = useState("");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(verifierCode, {});

  if (etat.ecran) return <EcranRefusConnexion ecran={etat.ecran} />;

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Vérification en deux étapes">
        {parEmail ? (
          <p>
            Saisissez le code à 6 chiffres envoyé à{" "}
            <span className="font-medium text-fg-primary">
              {titulaire?.email ?? "votre adresse"}
            </span>
            . Il est valable 5 minutes.
          </p>
        ) : (
          <p>
            Ouvrez votre application d’authentification et saisissez le code à 6 chiffres affiché
            pour Délibéra.
          </p>
        )}
      </EnTeteEcran>
      {titulaire ? <CarteTitulaire titulaire={titulaire} /> : null}

      <form
        action={(donnees) => {
          action(donnees);
          setCode("");
        }}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="suite" value={suite} />
        <input type="hidden" name="code" value={code} />
        <MessageFormulaire message={etat.message} />
        <SaisieCode
          libelle="Code de vérification"
          valeur={code}
          onChange={setCode}
          erreur={code.length === 0 ? etat.erreurs?.code : undefined}
          autoFocus
        />
        <BoutonEnvoi className="w-full" disabled={code.length !== 6}>
          Vérifier
        </BoutonEnvoi>
      </form>
      {etat.etapeExpiree ? (
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          Se reconnecter
        </Link>
      ) : parEmail ? (
        <>
          <RenvoiCode suite={suite} />
          <p className="text-xs text-fg-tertiary">
            Rien reçu ? Regardez dans les courriers indésirables. Pour ne plus attendre de courriel,
            enregistrez une application d’authentification dans « Mon compte ».
          </p>
        </>
      ) : (
        <Link href={ROUTES.plusDAcces} className={buttonVariants({ variant: "ghost" })}>
          Je n’ai plus accès à mon application
        </Link>
      )}
    </div>
  );
}
