"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("securite");
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerMotDePasse, {});
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("impose.titre")}>
        <p>
          {t("impose.introduction", {
            prenom: titulaire?.prenom ?? "",
            aPrenom: titulaire ? "oui" : "non",
          })}
        </p>
      </EnTeteEcran>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="suite" value={suite} />
        <MessageFormulaire message={etat.message} />
        <ChampsNouveauMotDePasse
          erreurs={etat.erreurs}
          libelleBouton={t("oubli.enregistrer")}
        />
      </form>
      {etat.etapeExpiree ? (
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          {t("code.seReconnecter")}
        </Link>
      ) : null}
    </div>
  );
}
