"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { buttonVariants } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
  ChampMotDePasse,
  ChampsNouveauMotDePasse,
} from "@/modules/securite/composants/champs-mot-de-passe";
import { EnTeteEcran, Mention } from "@/modules/securite/composants/elements";

import { activerEtudiant, connecterEtudiant, type EtatFormulaireEtudiant } from "../actions";

function ChampsIdentite({ etat }: { etat: EtatFormulaireEtudiant }) {
  const t = useTranslations("portail.etudiant.acces");
  return (
    <>
      <InputField
        label={t("ecole")}
        name="ecole"
        autoComplete="organization"
        placeholder={t("ecoleExemple")}
        description={t("ecoleAide")}
        defaultValue={etat.valeurs?.ecole}
        autoFocus
        required
        error={etat.erreurs?.ecole}
      />
      <InputField
        label={t("matricule")}
        name="matricule"
        autoComplete="username"
        defaultValue={etat.valeurs?.matricule}
        required
        error={etat.erreurs?.matricule}
      />
    </>
  );
}

/** Connexion de l'étudiant : code de l'école, matricule et mot de passe (décision 0048). */
export function EcranConnexionEtudiant({ suite }: { suite: string }) {
  const t = useTranslations("portail.etudiant.acces");
  const [etat, action] = useActionState(connecterEtudiant, {});
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("connexionTitre")}>
        <p>{t("connexionIntroduction")}</p>
      </EnTeteEcran>
      <MessageFormulaire message={etat.message} />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="suite" value={suite} />
        <ChampsIdentite etat={etat} />
        <ChampMotDePasse
          label={t("motDePasse")}
          name="motDePasse"
          autoComplete="current-password"
          required
          error={etat.erreurs?.motDePasse}
        />
        <BoutonEnvoi className="w-full">{t("seConnecter")}</BoutonEnvoi>
      </form>
      <Link
        href={ROUTES.activationEtudiant}
        className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
      >
        {t("jAiUnCode")}
      </Link>
      <Mention>{t("oubli")}</Mention>
    </div>
  );
}

/**
 * Activation : le code remis par l'école, puis le mot de passe choisi. Sert aussi après un mot de
 * passe oublié (nouveau code).
 */
export function EcranActivationEtudiant() {
  const t = useTranslations("portail.etudiant.acces");
  const [etat, action] = useActionState(activerEtudiant, {});
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("activationTitre")}>
        <p>{t("activationIntroduction")}</p>
      </EnTeteEcran>
      <MessageFormulaire message={etat.message} />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <ChampsIdentite etat={etat} />
        <InputField
          label={t("code")}
          name="code"
          autoComplete="one-time-code"
          placeholder="XXXX-XXXX"
          className="font-mono uppercase"
          defaultValue={etat.valeurs?.code}
          required
          error={etat.erreurs?.code}
        />
        <ChampsNouveauMotDePasse erreurs={etat.erreurs} libelleBouton={t("activer")} />
      </form>
      <Link
        href={ROUTES.connexionEtudiant}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-center")}
      >
        {t("dejaActive")}
      </Link>
    </div>
  );
}
