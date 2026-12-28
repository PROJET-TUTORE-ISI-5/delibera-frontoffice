"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useFormatage } from "@/i18n/formatage";
import type { TraducteurLibre } from "@/i18n/cles";

import { fermerLesAutresSessions, fermerUneSession } from "../actions";
import { detailSession, libelleAppareil } from "../libelles";
import type { ResultatAction, SessionReponse } from "../types";

/**
 * Sessions ouvertes (maquette « Mon compte ») : appareil, ouverture et dernière activité ; celle de
 * ce navigateur est marquée « Session actuelle », les autres se ferment une à une ou ensemble.
 * Après une action, la Server Function relit la liste (revalidatePath).
 */
export function ListeSessions({
  sessions,
  maintenant,
  fuseau,
}: {
  sessions: SessionReponse[];
  /** Instant de l'affichage (ISO), pour « aujourd’hui » et « hier ». */
  maintenant: string;
  fuseau?: string;
}) {
  const t = useTranslations();
  const libre = t as unknown as TraducteurLibre;
  const formatage = useFormatage();
  const [enCours, demarrer] = useTransition();
  const [cible, setCible] = useState<number | "autres" | null>(null);
  const instant = new Date(maintenant);
  const autres = sessions.filter((s) => !s.courante).length;

  function executer(quoi: number | "autres", action: () => Promise<ResultatAction>) {
    setCible(quoi);
    demarrer(async () => {
      const resultat = await action();
      if (resultat.ok) toast.success(resultat.message);
      else toast.error(resultat.message);
      setCible(null);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {sessions.length === 0 ? (
        <p className="py-2.5 text-sm text-fg-tertiary">{t("securite.monCompte.sessions.aucune")}</p>
      ) : (
        <ul
          className="flex flex-col divide-y divide-border-divider"
          aria-label={t("securite.monCompte.sessions.liste")}
        >
          {sessions.map((session) => {
            const appareil = libelleAppareil(libre, session.appareil);
            return (
              <li key={session.id} className="flex items-center justify-between gap-4 py-2.5">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm text-fg-primary">{appareil}</span>
                  <span className="text-xs text-fg-tertiary">
                    {detailSession(libre, formatage, session, instant, fuseau)}
                  </span>
                </div>
                {session.courante ? (
                  <span className="shrink-0 text-sm font-medium text-fg-primary">
                    {t("securite.monCompte.sessions.actuelle")}
                  </span>
                ) : (
                  <Button
                    variant="link"
                    size="sm"
                    className="shrink-0 text-brand-blue"
                    aria-label={t("securite.monCompte.sessions.fermerSession", { appareil })}
                    loading={enCours && cible === session.id}
                    disabled={enCours}
                    onClick={() => executer(session.id, () => fermerUneSession(session.id))}
                  >
                    {t("commun.fermer")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {autres > 0 ? (
        <div>
          <Button
            variant="secondary"
            loading={enCours && cible === "autres"}
            disabled={enCours}
            onClick={() => executer("autres", fermerLesAutresSessions)}
          >
            <LogOut aria-hidden />
            {t("securite.monCompte.sessions.fermerAutres")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
