"use client";

import Image from "next/image";
import { useActionState, useState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { CopyButton } from "@/components/ui/copy-button";
import { FieldDescription } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";

import { activer, activerDoubleAuthentification, type EtatFormulaire } from "../actions";
import { etapesPremiereConnexion, grouperCle } from "../premiere-connexion";
import type { ContexteActivation } from "../types";
import { ChampsNouveauMotDePasse } from "./champs-mot-de-passe";
import { SaisieCode } from "./ecran-code";
import { EcranLienExpire } from "./ecrans-mot-de-passe";
import { EnTeteEcran } from "./elements";

/**
 * CU12 – première connexion avec le lien d'activation (maquettes « Première connexion – mot de
 * passe », « – double authentification », et leurs variantes sans double authentification).
 * La dernière étape, « Vos accès », est une page de l'espace connecté (/mon-compte/acces).
 */
export function ParcoursActivation({
  jeton,
  contexte,
}: {
  jeton: string;
  contexte: ContexteActivation;
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(activer, {});
  const etapes = etapesPremiereConnexion(contexte.doubleAuthentificationExigee);
  const { titulaire } = contexte;

  if (etat.lienExpire) return <EcranLienExpire lien="activation" />;
  if (etat.enrolement) {
    return (
      <EtapeVerification
        etapes={etapes}
        enrolement={etat.enrolement}
        ecole={titulaire.ecole?.code ?? "Votre école"}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={etapes} current={0} aria-label="Étapes de la première connexion" />
      <EnTeteEcran titre="Définissez votre mot de passe">
        <p>
          Bienvenue {titulaire.prenom}. Votre compte {titulaire.email} a été créé par
          l’administrateur {titulaire.ecole ? `de ${titulaire.ecole.nom}` : "de votre école"} :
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

/** Étape « Vérification » : QR code (ou clé), puis premier code de l'application. */
function EtapeVerification({
  etapes,
  enrolement,
  ecole,
}: {
  etapes: { title: string }[];
  enrolement: { cleSecrete: string; qrCode: string };
  ecole: string;
}) {
  const [code, setCode] = useState("");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(
    activerDoubleAuthentification,
    {},
  );

  if (etat.lienExpire) return <EcranLienExpire lien="activation" />;

  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={etapes} current={1} aria-label="Étapes de la première connexion" />
      <EnTeteEcran titre="Activez la double authentification">
        <p>
          {ecole} exige un code à usage unique à chaque connexion. Scannez ce QR code avec une
          application d’authentification (Google Authenticator, Microsoft Authenticator…).
        </p>
      </EnTeteEcran>

      <div className="flex flex-col gap-4 rounded-(--radius-card) border border-border-subtle bg-bg-inset p-4 sm:flex-row sm:items-center">
        <div className="self-center rounded-(--radius-row) bg-bg-surface p-2 shadow-(--shadow-card)">
          <Image
            src={enrolement.qrCode}
            alt="QR code à scanner avec votre application d’authentification"
            width={120}
            height={120}
            unoptimized
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-sm font-semibold text-fg-primary">Impossible de scanner ?</p>
          <p className="text-xs text-fg-tertiary">Saisissez cette clé dans l’application :</p>
          <code className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 font-mono text-sm font-semibold tracking-wider break-all text-fg-primary">
            {grouperCle(enrolement.cleSecrete)}
          </code>
          <CopyButton
            value={enrolement.cleSecrete}
            label="Copier la clé"
            copiedLabel="Clé copiée"
            className="self-start"
          />
        </div>
      </div>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="code" value={code} />
        <MessageFormulaire message={etat.message} />
        <div className="flex flex-col gap-1.5">
          <SaisieCode
            libelle="Code affiché par l’application"
            valeur={code}
            onChange={setCode}
            erreur={etat.erreurs?.code}
          />
          {etat.erreurs?.code ? null : (
            <FieldDescription>Le code change toutes les 30 secondes.</FieldDescription>
          )}
        </div>
        <BoutonEnvoi className="w-full" disabled={code.length !== 6}>
          Activer et continuer
        </BoutonEnvoi>
      </form>
    </div>
  );
}
