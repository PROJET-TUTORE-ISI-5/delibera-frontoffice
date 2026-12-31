"use client";

import { BellOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import type { TraducteurLibre } from "@/i18n/cles";
import { cn } from "@/lib/utils";
import {
  chargerCloche,
  compterNonLues,
  marquerLue,
  marquerToutesLues,
} from "@/modules/notifications/actions";
import {
  dateRelative,
  lienNotification,
  titreNotification,
} from "@/modules/notifications/libelles";
import type { NotificationVue } from "@/modules/notifications/types";
import { reprendrePushWeb } from "@/modules/push/use-push-web";

import { BoutonNotifications } from "./bouton-notifications";

/** Intervalle d'interrogation du nombre de non lues (décision 0016). */
export const INTERVALLE_MS = 60_000;

/**
 * Cloche de la barre supérieure (décision 0016) : pastille quand une notification est non lue,
 * panneau des 20 plus récentes à l'ouverture. Le nombre est relu toutes les 60 s et au retour sur
 * l'onglet. Un clic marque la notification comme lue et ouvre la délibération concernée.
 *
 * En temps réel quand les notifications du navigateur sont allumées (décision 0051 de l'API) :
 * le service worker relaie chaque push aux onglets ouverts, qui mettent la pastille à jour et
 * affichent un toast.
 */
export function ClocheNotifications({ compteId }: { compteId?: number }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [nonLues, setNonLues] = useState(0);
  const [notifications, setNotifications] = useState<NotificationVue[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  // Dernières valeurs pour le toast, sans réinstaller l'écoute à chaque rendu.
  const pourToast = useRef({ router, ouvrirLibelle: t("ouvrir") });
  useEffect(() => {
    pourToast.current = { router, ouvrirLibelle: t("ouvrir") };
  });

  useEffect(() => {
    let actif = true;
    const rafraichir = () => {
      void compterNonLues().then((resultat) => {
        if (actif && resultat.ok) setNonLues(resultat.valeur);
      });
    };
    rafraichir();
    const minuterie = window.setInterval(rafraichir, INTERVALLE_MS);
    const auRetour = () => {
      if (document.visibilityState === "visible") rafraichir();
    };
    document.addEventListener("visibilitychange", auRetour);
    const travailleur = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    const auPush = (evenement: MessageEvent) => {
      const donnees = evenement.data as {
        type?: unknown;
        titre?: unknown;
        corps?: unknown;
        donnees?: { deliberationId?: unknown };
      };
      if (donnees?.type !== "delibera-notification" || typeof donnees.titre !== "string") return;
      rafraichir();
      // Le panneau relira la liste à sa prochaine ouverture.
      setNotifications(null);
      const id = Number(donnees.donnees?.deliberationId);
      const lien = Number.isInteger(id) && id > 0 ? lienNotification({ deliberationId: id }) : null;
      toast.info(donnees.titre, {
        description: typeof donnees.corps === "string" ? donnees.corps : undefined,
        action: lien
          ? {
              label: pourToast.current.ouvrirLibelle,
              onClick: () => pourToast.current.router.push(lien),
            }
          : undefined,
      });
    };
    travailleur?.addEventListener("message", auPush);
    return () => {
      actif = false;
      window.clearInterval(minuterie);
      document.removeEventListener("visibilitychange", auRetour);
      travailleur?.removeEventListener("message", auPush);
    };
  }, []);

  useEffect(() => {
    if (compteId !== undefined) void reprendrePushWeb(compteId);
  }, [compteId]);

  function changerOuverture(valeur: boolean) {
    setOuvert(valeur);
    if (!valeur) return;
    setErreur(null);
    demarrer(async () => {
      const resultat = await chargerCloche();
      if (resultat.ok) {
        setNotifications(resultat.valeur.notifications);
        setNonLues(resultat.valeur.nonLues);
      } else {
        setErreur(resultat.message);
      }
    });
  }

  function ouvrir(n: NotificationVue) {
    if (!n.lue) {
      setNotifications(
        (liste) => liste?.map((x) => (x.id === n.id ? { ...x, lue: true } : x)) ?? null,
      );
      setNonLues((nombre) => Math.max(nombre - 1, 0));
      void marquerLue(n.id);
    }
    const lien = lienNotification(n);
    if (lien) {
      setOuvert(false);
      router.push(lien);
    }
  }

  function toutMarquer() {
    demarrer(async () => {
      const resultat = await marquerToutesLues();
      if (resultat.ok) {
        setNotifications((liste) => liste?.map((x) => ({ ...x, lue: true })) ?? null);
        setNonLues(0);
      } else {
        setErreur(resultat.message);
      }
    });
  }

  return (
    <Popover open={ouvert} onOpenChange={changerOuverture}>
      <PopoverTrigger asChild>
        <BoutonNotifications aNonLu={nonLues > 0} nonLues={nonLues} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold text-fg-primary">{t("titre")}</h2>
          {nonLues > 0 ? (
            <Button variant="ghost" size="sm" onClick={toutMarquer} disabled={enCours}>
              {t("toutMarquer")}
            </Button>
          ) : null}
        </div>
        <Contenu
          notifications={notifications}
          erreur={erreur}
          chargement={enCours && notifications === null}
          onOuvrir={ouvrir}
        />
      </PopoverContent>
    </Popover>
  );
}

function Contenu({
  notifications,
  erreur,
  chargement,
  onOuvrir,
}: {
  notifications: NotificationVue[] | null;
  erreur: string | null;
  chargement: boolean;
  onOuvrir: (n: NotificationVue) => void;
}) {
  const t = useTranslations("notifications");
  const libre = useTranslations() as unknown as TraducteurLibre;
  const langue = useLocale();
  if (erreur) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-status-danger">
        {erreur}
      </p>
    );
  }
  if (chargement || notifications === null) {
    return (
      <div className="space-y-3 px-4 py-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={<BellOff aria-hidden />}
        title={t("aucune")}
        description={t("aucuneDetail")}
        className="py-8"
      />
    );
  }
  return (
    <ul className="max-h-96 divide-y divide-border-subtle overflow-y-auto">
      {notifications.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            onClick={() => onOuvrir(n)}
            className={cn(
              "hover:bg-bg-subtle focus-visible:bg-bg-subtle flex w-full gap-3 px-4 py-3 text-left focus-visible:outline-none",
              !n.lue && "bg-brand-blue/5",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-1.5 size-2 shrink-0 rounded-full",
                n.lue ? "bg-transparent" : "bg-brand-blue",
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={cn("truncate text-sm text-fg-primary", !n.lue && "font-semibold")}>
                  {titreNotification(libre, n)}
                  {!n.lue ? <span className="sr-only">{t("nonLue")}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-fg-tertiary">
                  {dateRelative(libre, langue, n.creeLe)}
                </span>
              </span>
              <span className="mt-0.5 block text-sm text-fg-secondary">{n.message}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
