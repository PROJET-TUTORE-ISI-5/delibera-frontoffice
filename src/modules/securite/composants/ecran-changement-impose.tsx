"use client";

import Link from "next/link";
import { useActionState } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";

import { changerMotDePasse, type EtatFormulaire } from "../actions";
import type { Titulaire } from "../types";
import { ChampsNouveauMotDePasse } from "./champs-mot-de-passe";
import { EnTeteEcran } from "./elements";

/**
 * CU00 – étape CHANGEMENT_MOT_DE_PASSE (POST /auth/mot-de-passe-initial) : le mot de passe
 * provisoire est remplacé avant l'ouverture de la session. Le mot de passe actuel vient d'être
 * vérifié par la connexion : l'API ne le redemande pas (le jeton d'étape en tient lieu).
 */
export function EcranChangementImpose({
  suite,
  titulaire,
}: {
  suite: string;
  titulaire?: Titulaire;
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerMotDePasse, {});
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Changez votre mot de passe">
        <p>
          {titulaire ? `${titulaire.prenom}, pour` : "Pour"} votre première connexion, remplacez le
          mot de passe provisoire par le vôtre.
        </p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="suite" value={suite} />
        <MessageFormulaire message={etat.message} />
        <ChampsNouveauMotDePasse
          erreurs={etat.erreurs}
          libelleBouton="Enregistrer le mot de passe"
        />
      </form>
      {etat.etapeExpiree ? (
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          Se reconnecter
        </Link>
      ) : null}
    </div>
  );
}
