"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { Alert } from "@/components/ui/alert";
import { PageContainer } from "@/components/ui/app-shell";
import { Button } from "@/components/ui/button";

/**
 * Erreur d'un écran de l'espace connecté (API injoignable, réponse inattendue…).
 * Le détail technique n'est jamais affiché : il est dans le journal du serveur (digest).
 */
export default function ErreurEspace({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations();
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <PageContainer>
      <Alert variant="danger" role="alert">
        {reference ? t("erreurs.ecranAvecReference", { reference }) : t("erreurs.ecran")}
      </Alert>
      <div>
        <Button variant="secondary" onClick={() => retry()}>
          <RefreshCw aria-hidden />
          {t("commun.reessayer")}
        </Button>
      </div>
    </PageContainer>
  );
}
