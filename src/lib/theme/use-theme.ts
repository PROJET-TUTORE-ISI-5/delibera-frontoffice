"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  CLE_THEME,
  EVENEMENT_THEME,
  REQUETE_SOMBRE,
  THEME_PAR_DEFAUT,
  appliquerTheme,
  enregistrerTheme,
  lireTheme,
  resoudre,
  systemeEstSombre,
  type Theme,
} from "./theme";

function abonner(rappel: () => void): () => void {
  const surStockage = (e: StorageEvent) => {
    if (e.key === null || e.key === CLE_THEME) rappel();
  };
  window.addEventListener("storage", surStockage);
  window.addEventListener(EVENEMENT_THEME, rappel);
  return () => {
    window.removeEventListener("storage", surStockage);
    window.removeEventListener(EVENEMENT_THEME, rappel);
  };
}

/** Choix de thème enregistré, tenu à jour (cet onglet et les autres) ; « système » au rendu serveur. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(abonner, lireTheme, () => THEME_PAR_DEFAUT);
  return [theme, enregistrerTheme];
}

/** Passe au thème opposé de celui qui est affiché (entrée « Changer de thème » du menu). */
export function basculerTheme(): void {
  enregistrerTheme(resoudre(lireTheme(), systemeEstSombre()) === "sombre" ? "clair" : "sombre");
}

/**
 * Garde la page alignée sur le choix : suit le système quand il change (choix « système ») et
 * applique un choix fait dans un autre onglet. Monté une fois, dans les fournisseurs.
 */
export function SuiviTheme(): null {
  const [theme] = useTheme();
  useEffect(() => {
    appliquerTheme(theme);
    if (theme !== "systeme" || typeof window.matchMedia !== "function") return;
    const requete = window.matchMedia(REQUETE_SOMBRE);
    const surChangement = () => appliquerTheme("systeme");
    requete.addEventListener("change", surChangement);
    return () => requete.removeEventListener("change", surChangement);
  }, [theme]);
  return null;
}
