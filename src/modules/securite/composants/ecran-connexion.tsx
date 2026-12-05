"use client";

import Link from "next/link";
import { useActionState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { connecter, type EtatFormulaire } from "../actions";
import { AIDE_IDENTIFIANTS } from "../messages";
import type { IssueGoogleAffichee } from "../types";
import { ChampMotDePasse } from "./champs-mot-de-passe";
import { EcranGoogleEnCours, LogoGoogle, useConnexionGoogle } from "./connexion-google";
import { EcranRefusConnexion } from "./ecrans-refus";
import { EnTeteEcran, Mention } from "./elements";

/**
 * CU00 – écran de connexion (maquettes « Connexion », « Connexion – échec (message neutre) »,
 * « Connexion – compte Google non rattaché », « Connexion – Google en cours »).
 * `suite` et `issueGoogle` sont lus par la page, côté serveur : le formulaire figure dans le HTML
 * avant le chargement du JavaScript.
 */
export function EcranConnexion({
  suite,
  issueGoogle,
}: {
  suite: string;
  issueGoogle?: IssueGoogleAffichee;
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(connecter, {});
  const google = useConnexionGoogle(suite);

  if (google.enCours) return <EcranGoogleEnCours onAnnuler={google.annuler} />;

  const ecran =
    etat.ecran ??
    (issueGoogle && issueGoogle.type !== "non-rattache" && issueGoogle.type !== "echec"
      ? issueGoogle
      : undefined);
  if (ecran) return <EcranRefusConnexion ecran={ecran} />;

  // Après un envoi, seul le résultat de cet envoi compte.
  const issue = Object.keys(etat).length === 0 ? issueGoogle : undefined;

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Connexion">
        <p>Saisissez l’adresse e-mail et le mot de passe de votre compte Délibéra.</p>
      </EnTeteEcran>

      {etat.neutre ? (
        <Alert variant="danger">
          <AlertTitle>{etat.message}</AlertTitle>
          <AlertDescription>{AIDE_IDENTIFIANTS}</AlertDescription>
        </Alert>
      ) : (
        <MessageFormulaire message={etat.message} />
      )}
      {issue?.type === "non-rattache" ? (
        <Alert variant="danger">
          <AlertTitle>Aucun compte Délibéra pour cette adresse Google</AlertTitle>
          <AlertDescription>
            {issue.email ? `${issue.email} n’est rattachée à aucun compte. ` : null}
            Utilisez l’adresse fournie par votre école ou contactez son administrateur.
          </AlertDescription>
        </Alert>
      ) : null}
      {issue?.type === "echec" ? (
        <MessageFormulaire message="La connexion avec Google n’a pas abouti. Réessayez, ou utilisez votre mot de passe." />
      ) : null}

      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="suite" value={suite} />
        <InputField
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="prenom.nom@ecole.cm"
          defaultValue={etat.valeurs?.email}
          autoFocus
          required
          error={etat.erreurs?.email}
        />
        <div className="flex flex-col gap-1">
          <ChampMotDePasse
            label="Mot de passe"
            name="motDePasse"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            required
            error={etat.erreurs?.motDePasse}
          />
          <Link
            href={ROUTES.motDePasseOublie}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-end")}
          >
            Mot de passe oublié ?
          </Link>
        </div>
        <BoutonEnvoi className="w-full">Se connecter</BoutonEnvoi>
      </form>

      <div className="flex items-center gap-3" role="separator" aria-label="ou">
        <span className="h-px flex-1 bg-border-divider" />
        <span className="text-xs text-fg-tertiary" aria-hidden>
          ou
        </span>
        <span className="h-px flex-1 bg-border-divider" />
      </div>

      <Button variant="secondary" className="w-full" onClick={google.demarrer}>
        <LogoGoogle />
        Continuer avec Google
      </Button>

      <Mention>Les comptes sont créés par l’administrateur de votre école.</Mention>
    </div>
  );
}
