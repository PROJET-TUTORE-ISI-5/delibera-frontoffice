"use client";

import { Building2, CircleX, MailCheck, MailWarning } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { Button, buttonVariants } from "@/components/ui/button";
import { useFormatage } from "@/i18n/formatage";
import { ROUTES } from "@/lib/routes";

import { repondreInvitation, type EtatInvitation } from "../invitation";
import type { ContexteInvitation } from "../invitation-serveur";
import { EnTeteEcran, LienRetour } from "./elements";

/** Lien d'invitation expiré, déjà utilisé ou retiré par l'école. */
export function EcranInvitationInvalide() {
  const t = useTranslations("securite.invitation");
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("invalideTitre")} icone={<MailWarning />} ton="avertissement">
        <p>{t("invalide")}</p>
      </EnTeteEcran>
      <LienRetour />
    </div>
  );
}

/**
 * Invitation dans une autre école (décision 0044 de l'API) : la personne garde son compte et son
 * mot de passe, et accepte ou refuse. Après l'acceptation, l'école apparaît dans le sélecteur de la
 * barre supérieure.
 */
export function ReponseInvitation({
  jeton,
  contexte,
}: {
  jeton: string;
  contexte: ContexteInvitation;
}) {
  const t = useTranslations("securite.invitation");
  const f = useFormatage();
  const [etat, action, enCours] = useActionState<EtatInvitation, FormData>(repondreInvitation, {});

  if (etat.invalide) return <EcranInvitationInvalide />;
  if (etat.issue) {
    const acceptee = etat.issue === "acceptee";
    return (
      <div className="flex flex-col gap-4">
        <EnTeteEcran
          titre={acceptee ? t("accepteeTitre") : t("refuseeTitre")}
          icone={acceptee ? <MailCheck /> : <CircleX />}
          ton={acceptee ? "succes" : "neutre"}
        >
          <p>
            {acceptee
              ? t("acceptee", { ecole: contexte.nomEcole })
              : t("refusee", { ecole: contexte.nomEcole })}
          </p>
        </EnTeteEcran>
        <Link href={ROUTES.connexion} className={buttonVariants({ variant: "primary" })}>
          {t("ouvrir")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("titre")} icone={<Building2 />}>
        <p>
          {t("intro", {
            ecole: `${contexte.nomEcole} (${contexte.sigleEcole})`,
            email: contexte.email,
          })}
        </p>
      </EnTeteEcran>
      <p className="text-sm text-fg-secondary">{t("aide")}</p>
      <p className="text-xs text-fg-tertiary">
        {t("validite", { date: f.formaterDate(contexte.expireLe) })}
      </p>
      <MessageFormulaire message={etat.message} />
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="jeton" value={jeton} />
        <Button type="submit" name="reponse" value="acceptation" disabled={enCours}>
          {t("accepter")}
        </Button>
        <Button type="submit" name="reponse" value="refus" variant="secondary" disabled={enCours}>
          {t("refuser")}
        </Button>
      </form>
    </div>
  );
}
