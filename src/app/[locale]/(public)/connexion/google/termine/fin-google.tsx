"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { destinationApresGoogle } from "@/lib/routes";
import { MESSAGE_GOOGLE } from "@/modules/securite/composants/connexion-google";
import { EnTeteEcran } from "@/modules/securite/composants/elements";

/**
 * Fin de l'échange avec Google, dans la fenêtre séparée : prévient la fenêtre de connexion (même
 * origine) puis se ferme. Ouverte seule (fenêtre bloquée, lien direct), elle va elle-même à
 * destination.
 */
export function FinGoogle({ vers }: { vers: string }) {
  const t = useTranslations("securite");
  useEffect(() => {
    const destination = destinationApresGoogle(vers);
    const ouvreuse = window.opener as Window | null;
    if (ouvreuse && ouvreuse !== window) {
      try {
        ouvreuse.postMessage({ type: MESSAGE_GOOGLE, vers: destination }, window.location.origin);
        window.close();
        return;
      } catch {
        // Fenêtre d'origine inaccessible : on continue ici.
      }
    }
    window.location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${destination}`);
  }, [vers]);

  return (
    <EnTeteEcran titre={t("titres.google")} icone={<RefreshCw className="animate-spin" />}>
      <p aria-live="polite">{t("google.finalisation")}</p>
    </EnTeteEcran>
  );
}
