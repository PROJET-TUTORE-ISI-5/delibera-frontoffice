"use client";

import { useCallback, useEffect, useState } from "react";

import { inscrirePushWeb, lireClePushWeb, retirerPushWeb } from "./actions";
import {
  abonnementActuel,
  abonner,
  desabonner,
  libelleNavigateur,
  permissionPush,
  pushWebPossible,
  type PermissionPush,
} from "./navigateur";

/** Choix du compte dans ce navigateur : repris à la connexion suivante (décision 0051). */
const cleChoix = (compteId: number) => `delibera.pushWeb.choix.${compteId}`;

export function lireChoix(compteId: number): boolean {
  try {
    return window.localStorage.getItem(cleChoix(compteId)) === "oui";
  } catch {
    return false;
  }
}

function noterChoix(compteId: number, actif: boolean): void {
  try {
    window.localStorage.setItem(cleChoix(compteId), actif ? "oui" : "non");
  } catch {
    // Stockage refusé (navigation privée) : le choix vaut pour la session seulement.
  }
}

/** Abonne ce navigateur et l'inscrit pour le compte ; rend faux si refusé par la personne. */
async function activer(clePublique: string): Promise<boolean> {
  const abonnement = await abonner(clePublique);
  if (!abonnement) return false;
  const resultat = await inscrirePushWeb({ ...abonnement, libelle: libelleNavigateur() });
  if (!resultat.ok) throw new Error(resultat.message);
  return true;
}

/**
 * À l'arrivée dans l'espace : si le compte avait allumé les notifications dans ce navigateur
 * (puis s'était déconnecté, ce qui retire l'abonnement), il est réinscrit sans rien demander.
 * La permission n'est jamais demandée ici : seulement par l'interrupteur de « Mon compte ».
 */
export async function reprendrePushWeb(compteId: number): Promise<void> {
  if (!pushWebPossible() || !lireChoix(compteId) || permissionPush() !== "accordee") return;
  try {
    const cle = await lireClePushWeb();
    if (!cle.ok || !cle.valeur) return;
    const actuel = await abonnementActuel();
    if (actuel) {
      const json = actuel.toJSON();
      if (json.endpoint && json.keys?.p256dh && json.keys.auth) {
        await inscrirePushWeb({
          jeton: json.endpoint,
          cleP256dh: json.keys.p256dh,
          cleAuth: json.keys.auth,
          libelle: libelleNavigateur(),
        });
      }
      return;
    }
    await activer(cle.valeur);
  } catch {
    // Confort seulement : la cloche reste la référence.
  }
}

export type EtatPushWeb = {
  /** Null tant que l'état n'est pas lu. */
  disponibilite: "lecture" | "possible" | "navigateur" | "plateforme";
  actif: boolean;
  permission: PermissionPush;
  enCours: boolean;
  erreur: string | null;
};

/** Interrupteur « Notifications du navigateur » de « Mon compte ». */
export function usePushWeb(compteId: number, messageEchec: string) {
  const [cle, setCle] = useState<string | null>(null);
  const [etat, setEtat] = useState<EtatPushWeb>({
    disponibilite: "lecture",
    actif: false,
    permission: "a-demander",
    enCours: false,
    erreur: null,
  });

  useEffect(() => {
    let vivant = true;
    if (!pushWebPossible()) {
      queueMicrotask(() => {
        if (vivant) setEtat((e) => ({ ...e, disponibilite: "navigateur" }));
      });
      return () => {
        vivant = false;
      };
    }
    void Promise.all([lireClePushWeb(), abonnementActuel()]).then(([lue, abonnement]) => {
      if (!vivant) return;
      if (!lue.ok || !lue.valeur) {
        setEtat((e) => ({ ...e, disponibilite: "plateforme" }));
        return;
      }
      setCle(lue.valeur);
      const permission = permissionPush();
      setEtat({
        disponibilite: "possible",
        actif: abonnement !== null && permission === "accordee" && lireChoix(compteId),
        permission,
        enCours: false,
        erreur: null,
      });
    });
    return () => {
      vivant = false;
    };
  }, [compteId]);

  const basculer = useCallback(
    async (voulu: boolean) => {
      if (!cle) return;
      setEtat((e) => ({ ...e, enCours: true, erreur: null }));
      try {
        if (!voulu) {
          const jeton = await desabonner();
          if (jeton) await retirerPushWeb(jeton);
          noterChoix(compteId, false);
          setEtat((e) => ({ ...e, actif: false, enCours: false }));
          return;
        }
        const actif = await activer(cle);
        noterChoix(compteId, actif);
        setEtat((e) => ({ ...e, actif, permission: permissionPush(), enCours: false }));
      } catch {
        setEtat((e) => ({
          ...e,
          enCours: false,
          permission: permissionPush(),
          erreur: messageEchec,
        }));
      }
    },
    [cle, compteId, messageEchec],
  );

  return { ...etat, basculer };
}
