"use client";

import { useActionState } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";

import { changerMotDePasse, type EtatFormulaire } from "../actions";
import { ChampMotDePasse, ChampsNouveauMotDePasse } from "./champs-mot-de-passe";
import { EnTeteEcran } from "./elements";

/** CU00 – mot de passe provisoire à remplacer avant toute autre action (doitChangerMotDePasse). */
export function EcranChangementImpose() {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerMotDePasse, {});
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Changez votre mot de passe">
        <p>Pour votre première connexion, remplacez le mot de passe provisoire par le vôtre.</p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <MessageFormulaire message={etat.message} />
        <ChampMotDePasse
          label="Mot de passe actuel"
          name="ancienMotDePasse"
          autoComplete="current-password"
          required
        />
        <ChampsNouveauMotDePasse
          erreurs={etat.erreurs}
          libelleBouton="Enregistrer le mot de passe"
        />
      </form>
    </div>
  );
}
