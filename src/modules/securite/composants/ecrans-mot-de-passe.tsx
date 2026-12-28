"use client";

import { MailCheck, MailWarning, Mail } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("securite");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(demanderReinitialisation, {});
  if (etat.succes && etat.valeurs?.email) {
    return <EcranLienEnvoye email={etat.valeurs.email} action={action} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("oubli.titre")}>
        <p>{t("oubli.introduction")}</p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <MessageFormulaire message={etat.message} />
        <InputField
          label={t("connexion.email")}
          name="email"
          type="email"
          autoComplete="username"
          placeholder={t("connexion.emailExemple")}
          defaultValue={etat.valeurs?.email}
          autoFocus
          required
          error={etat.erreurs?.email}
        />
        <BoutonEnvoi className="w-full">{t("oubli.envoyer")}</BoutonEnvoi>
      </form>
      <LienRetour />
    </div>
  );
}

/** Même réponse que le compte existe ou non ; renvoi possible après un court délai. */
function EcranLienEnvoye({ email, action }: { email: string; action: (d: FormData) => void }) {
  const t = useTranslations("securite.oubli");
  const [restant, setRestant] = useState(DELAI_RENVOI_S);
  useEffect(() => {
    if (restant <= 0) return;
    const minuterie = setTimeout(() => setRestant((r) => r - 1), 1000);
    return () => clearTimeout(minuterie);
  }, [restant]);

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("envoyeTitre")} icone={<Mail />}>
        <p>{t("envoye", { email })}</p>
      </EnTeteEcran>
      <form
        action={(donnees) => {
          action(donnees);
          setRestant(DELAI_RENVOI_S);
        }}
      >
        <input type="hidden" name="email" value={email} />
        <BoutonEnvoi variant="secondary" className="w-full" disabled={restant > 0}>
          {restant > 0 ? t("renvoyerDans", { secondes: restant }) : t("renvoyer")}
        </BoutonEnvoi>
      </form>
      <Mention>{t("rienRecu")}</Mention>
      <LienRetour />
    </div>
  );
}

/** Lien de réinitialisation (30 min) ou d'activation (72 h) expiré ou déjà utilisé. */
export function EcranLienExpire({ lien }: { lien: "reinitialisation" | "activation" }) {
  const t = useTranslations("securite.oubli");
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("expireTitre")} icone={<MailWarning />} ton="avertissement">
        <p>{lien === "activation" ? t("expireActivation") : t("expireReinitialisation")}</p>
      </EnTeteEcran>
      <Link href={ROUTES.motDePasseOublie} className={buttonVariants({ variant: "primary" })}>
        {t("nouveauLien")}
      </Link>
      <LienRetour />
    </div>
  );
}

/** CU18 – nouveau mot de passe avec le lien reçu (maquettes « Nouveau mot de passe », « Mot de passe modifié »). */
export function EcranNouveauMotDePasse({ jeton, email }: { jeton: string; email?: string }) {
  const t = useTranslations("securite");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(reinitialiser, {});

  if (etat.lienExpire) return <EcranLienExpire lien="reinitialisation" />;
  if (etat.succes) {
    return (
      <div className="flex flex-col gap-4">
        <EnTeteEcran titre={t("oubli.modifieTitre")} icone={<MailCheck />} ton="succes">
          <p>{t("oubli.modifie")}</p>
        </EnTeteEcran>
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          {t("connexion.seConnecter")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("oubli.nouveauTitre")}>
        <p>
          {email ? t("oubli.pourLeCompte", { email }) : ""}
          {t("oubli.nouveauAide")}
        </p>
      </EnTeteEcran>
      <OuvrirDansApplication jeton={jeton} />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="jeton" value={jeton} />
        <MessageFormulaire message={etat.message} />
        <ChampsNouveauMotDePasse
          erreurs={etat.erreurs}
          libelleBouton={t("oubli.enregistrer")}
        />
      </form>
    </div>
  );
}
