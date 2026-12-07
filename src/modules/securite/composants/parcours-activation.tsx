"use client";

import { useActionState } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";

import { activer, type EtatFormulaire } from "../actions";
import { ChampsNouveauMotDePasse } from "./champs-mot-de-passe";
import { EcranLienExpire } from "./ecrans-mot-de-passe";
import { EnTeteEcran } from "./elements";

/**
 * CU12 – première connexion avec le lien d'activation (maquette « Première connexion – mot de
 * passe »). La suite dépend de l'école : « Vérification » (/connexion/application) si elle exige la
 * double authentification, puis « Vos accès » (/mon-compte/acces).
 *
 * L'API ne dit rien du compte avant l'activation (pas de route de contexte du lien) : l'écran
 * n'affiche ni le nom, ni le nombre d'étapes, qui apparaissent aux étapes suivantes.
 */
export function ParcoursActivation({ jeton }: { jeton: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(activer, {});

  if (etat.lienExpire) return <EcranLienExpire lien="activation" />;

  return (
    <div className="flex flex-col gap-6">
      <EnTeteEcran titre="Définissez votre mot de passe">
        <p>
          Bienvenue sur Délibéra. Votre compte a été créé par l’administrateur de votre école :
          choisissez votre mot de passe pour l’activer.
        </p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="jeton" value={jeton} />
        <MessageFormulaire message={etat.message} />
        <ChampsNouveauMotDePasse erreurs={etat.erreurs} libelleBouton="Continuer" />
      </form>
    </div>
  );
}
