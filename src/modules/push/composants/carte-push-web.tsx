"use client";

import { useTranslations } from "next-intl";

import { Switch } from "@/components/ui/switch";

import { usePushWeb } from "../use-push-web";

/**
 * « Notifications du navigateur » dans « Mon compte » (décision 0051 de l'API) : au choix de
 * chacun, pour ce navigateur. Chaque nouvelle notification de la cloche s'affiche aussi dans le
 * système, même onglet fermé.
 */
export function CartePushWeb({ compteId }: { compteId: number }) {
  const t = useTranslations("pushWeb");
  const push = usePushWeb(compteId, t("echec"));

  if (push.disponibilite === "lecture") {
    return <p className="text-sm text-fg-tertiary">{t("lecture")}</p>;
  }
  if (push.disponibilite !== "possible") {
    return (
      <p className="text-sm text-fg-secondary">
        {push.disponibilite === "navigateur" ? t("navigateurIncompatible") : t("nonConfigure")}
      </p>
    );
  }

  const bloque = push.permission === "refusee" && !push.actif;
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="push-web"
        className="flex cursor-pointer items-center justify-between gap-4 py-1"
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-sm text-fg-primary">{t("recevoir")}</span>
          <span className="text-xs text-fg-tertiary">
            {push.enCours ? t("enCours") : push.actif ? t("actives") : t("coupees")}
          </span>
        </span>
        <Switch
          id="push-web"
          checked={push.actif}
          disabled={push.enCours || bloque}
          onCheckedChange={(valeur) => void push.basculer(valeur)}
        />
      </label>
      {bloque ? (
        <p role="status" className="text-sm text-badge-orange">
          {t("refusees")}
        </p>
      ) : null}
      {push.erreur ? (
        <p role="alert" className="text-sm text-status-danger">
          {push.erreur}
        </p>
      ) : null}
    </div>
  );
}
