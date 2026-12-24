"use client";

import { MailCheck, MailWarning, Mail } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { buttonVariants } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { ROUTES } from "@/lib/routes";

import { demanderReinitialisation, reinitialiser, type EtatFormulaire } from "../actions";
import { ChampsNouveauMotDePasse } from "./champs-mot-de-passe";
import { EnTeteEcran, LienRetour, Mention } from "./elements";
import { OuvrirDansApplication } from "./ouvrir-application";

/** Délai avant de pouvoir renvoyer le lien (maquette « Mot de passe oublié – lien envoyé »). */
export const DELAI_RENVOI_S = 45;

/** CU18 – demande du lien (maquettes « Mot de passe oublié » et « – lien envoyé »). */
export function EcranMotDePasseOublie() {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(demanderReinitialisation, {});
  if (etat.succes && etat.valeurs?.email) {
    return <EcranLienEnvoye email={etat.valeurs.email} action={action} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Mot de passe oublié">
        <p>
          Saisissez l’adresse e-mail de votre compte : nous vous enverrons un lien pour choisir un
          nouveau mot de passe.
        </p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <MessageFormulaire message={etat.message} />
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
        <BoutonEnvoi className="w-full">Envoyer le lien</BoutonEnvoi>
      </form>
      <LienRetour />
    </div>
  );
}

/** Même réponse que le compte existe ou non ; renvoi possible après un court délai. */
function EcranLienEnvoye({ email, action }: { email: string; action: (d: FormData) => void }) {
  const [restant, setRestant] = useState(DELAI_RENVOI_S);
  useEffect(() => {
    if (restant <= 0) return;
    const minuterie = setTimeout(() => setRestant((r) => r - 1), 1000);
    return () => clearTimeout(minuterie);
  }, [restant]);

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Vérifiez votre boîte de réception" icone={<Mail />}>
        <p>
          Si un compte est associé à {email}, un lien vient d’y être envoyé. Il est valable 30
          minutes.
        </p>
      </EnTeteEcran>
      <form
        action={(donnees) => {
          action(donnees);
          setRestant(DELAI_RENVOI_S);
        }}
      >
        <input type="hidden" name="email" value={email} />
        <BoutonEnvoi variant="secondary" className="w-full" disabled={restant > 0}>
          {restant > 0 ? `Renvoyer le lien dans ${restant} s` : "Renvoyer le lien"}
        </BoutonEnvoi>
      </form>
      <Mention>Rien reçu ? Vérifiez vos courriers indésirables.</Mention>
      <LienRetour />
    </div>
  );
}

/** Lien de réinitialisation (30 min) ou d'activation (72 h) expiré ou déjà utilisé. */
export function EcranLienExpire({ lien }: { lien: "reinitialisation" | "activation" }) {
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Ce lien a expiré" icone={<MailWarning />} ton="avertissement">
        <p>
          {lien === "activation"
            ? "Les liens d’activation sont valables 72 heures et ne servent qu’une seule fois. Demandez un nouveau lien : il vous sera envoyé à l’adresse de votre compte."
            : "Les liens de réinitialisation sont valables 30 minutes et ne servent qu’une seule fois."}
        </p>
      </EnTeteEcran>
      <Link href={ROUTES.motDePasseOublie} className={buttonVariants({ variant: "primary" })}>
        Demander un nouveau lien
      </Link>
      <LienRetour />
    </div>
  );
}

/** CU18 – nouveau mot de passe avec le lien reçu (maquettes « Nouveau mot de passe », « Mot de passe modifié »). */
export function EcranNouveauMotDePasse({ jeton, email }: { jeton: string; email?: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(reinitialiser, {});

  if (etat.lienExpire) return <EcranLienExpire lien="reinitialisation" />;
  if (etat.succes) {
    return (
      <div className="flex flex-col gap-4">
        <EnTeteEcran titre="Mot de passe modifié" icone={<MailCheck />} ton="succes">
          <p>
            Vous pouvez vous connecter avec votre nouveau mot de passe. Votre application
            d’authentification reste associée à votre compte.
          </p>
        </EnTeteEcran>
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          Se connecter
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre="Nouveau mot de passe">
        <p>
          {email ? `Pour le compte ${email}. ` : ""}Choisissez un mot de passe que vous n’utilisez
          nulle part ailleurs.
        </p>
      </EnTeteEcran>
      <OuvrirDansApplication jeton={jeton} />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="jeton" value={jeton} />
        <MessageFormulaire message={etat.message} />
        <ChampsNouveauMotDePasse
          erreurs={etat.erreurs}
          libelleBouton="Enregistrer le mot de passe"
        />
      </form>
    </div>
  );
}
