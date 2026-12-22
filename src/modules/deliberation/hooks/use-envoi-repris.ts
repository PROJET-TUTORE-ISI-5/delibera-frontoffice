"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { CODES_CLIENT } from "@/lib/api/probleme";

/**
 * Envoi d'une saisie du jury qui survit à une coupure réseau (maquette « États – connexion perdue
 * en séance ») : la saisie reste en place et repart seule, après un délai croissant ou dès le
 * retour du réseau. La fermeture de l'onglet demande confirmation tant qu'elle n'est pas partie.
 */

/** Délais avant chaque nouvelle tentative, en secondes ; le dernier se répète. */
export const DELAIS_REPRISE_S = [5, 10, 20, 30] as const;

export function delaiReprise(echecs: number): number {
  return DELAIS_REPRISE_S[Math.min(Math.max(echecs, 1), DELAIS_REPRISE_S.length) - 1]!;
}

type Resultat = { ok: boolean; code?: string };

/** La réponse dit que l'API ou le réseau est injoignable : la saisie n'est pas arrivée. */
export const estCoupure = (r: Resultat) => !r.ok && r.code === CODES_CLIENT.API_INJOIGNABLE;

export type Coupure = { echecs: number; restant: number };

export function useEnvoiRepris<R extends Resultat>(
  /** Appelé une fois, avec la réponse ; `apresCoupure` si au moins un envoi a échoué avant. */
  surReponse: (r: R, apresCoupure: boolean) => void,
) {
  const [enCours, demarrer] = useTransition();
  const [coupure, setCoupure] = useState<Coupure>();
  const envoi = useRef<(() => Promise<R>) | undefined>(undefined);
  const echecs = useRef(0);
  const actif = useRef(false);
  const rappel = useRef(surReponse);
  useEffect(() => {
    rappel.current = surReponse;
  });

  const executer = useCallback(() => {
    const fonction = envoi.current;
    if (!fonction || actif.current) return;
    actif.current = true;
    demarrer(async () => {
      let reponse: R | undefined;
      try {
        reponse = await fonction();
      } catch {
        // Le navigateur n'a pas joint le serveur (Server Function sans réseau).
        reponse = undefined;
      }
      actif.current = false;
      if (envoi.current !== fonction) return; // envoi abandonné entre-temps
      if (reponse === undefined || estCoupure(reponse)) {
        echecs.current += 1;
        setCoupure({ echecs: echecs.current, restant: delaiReprise(echecs.current) });
        return;
      }
      const apresCoupure = echecs.current > 0;
      envoi.current = undefined;
      echecs.current = 0;
      setCoupure(undefined);
      rappel.current(reponse, apresCoupure);
    });
  }, []);

  /** Envoie une saisie ; elle sera renvoyée telle quelle après une coupure. */
  const envoyer = useCallback(
    (fonction: () => Promise<R>) => {
      envoi.current = fonction;
      echecs.current = 0;
      executer();
    },
    [executer],
  );

  /** Renonce à l'envoi en attente ; la saisie reste dans le formulaire. */
  const abandonner = useCallback(() => {
    envoi.current = undefined;
    echecs.current = 0;
    setCoupure(undefined);
  }, []);

  // Compte à rebours, puis nouvelle tentative.
  useEffect(() => {
    if (!coupure || enCours) return;
    const minuteur = setTimeout(() => {
      if (coupure.restant <= 1) executer();
      else setCoupure({ ...coupure, restant: coupure.restant - 1 });
    }, 1000);
    return () => clearTimeout(minuteur);
  }, [coupure, enCours, executer]);

  // Retour du réseau : on n'attend pas la fin du compte à rebours. Fermeture : confirmation.
  useEffect(() => {
    if (!coupure) return;
    const enLigne = () => executer();
    const fermeture = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("online", enLigne);
    window.addEventListener("beforeunload", fermeture);
    return () => {
      window.removeEventListener("online", enLigne);
      window.removeEventListener("beforeunload", fermeture);
    };
  }, [coupure, executer]);

  return { envoyer, enCours, coupure, reessayer: executer, abandonner };
}
