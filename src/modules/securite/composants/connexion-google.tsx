"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { destinationApresGoogle, ROUTES } from "@/lib/routes";

import { EnTeteEcran } from "./elements";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Message envoyé par la fenêtre Google à la fenêtre de connexion (même origine seulement). */
export const MESSAGE_GOOGLE = "delibera:google";

/**
 * Connexion avec Google dans une fenêtre séparée (maquette « Connexion – Google en cours »).
 * La fenêtre suit l'échange OAuth côté serveur (/connexion/google, puis /retour) et, une fois
 * terminée, indique à cette page où aller. Si le navigateur bloque la fenêtre, la page entière
 * part chez Google.
 */
export function useConnexionGoogle(suite: string) {
  const [enCours, setEnCours] = useState(false);
  const fenetre = useRef<Window | null>(null);

  useEffect(() => {
    function recevoir(evenement: MessageEvent) {
      if (evenement.origin !== window.location.origin) return;
      if (fenetre.current && evenement.source !== fenetre.current) return;
      const donnees = evenement.data as { type?: unknown; vers?: unknown } | null;
      if (donnees?.type !== MESSAGE_GOOGLE || typeof donnees.vers !== "string") return;
      // Rechargement complet voulu : la page suivante doit lire les cookies posés par le retour.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- voir ci-dessus
      window.location.assign(`${BASE}${destinationApresGoogle(donnees.vers)}`);
    }
    window.addEventListener("message", recevoir);
    return () => window.removeEventListener("message", recevoir);
  }, []);

  useEffect(() => {
    if (!enCours) return;
    // Fenêtre fermée sans aboutir : on revient au formulaire.
    const veille = setInterval(() => {
      if (fenetre.current?.closed) setEnCours(false);
    }, 500);
    return () => clearInterval(veille);
  }, [enCours]);

  const demarrer = useCallback(() => {
    const url = `${BASE}${ROUTES.connexionGoogle}?suite=${encodeURIComponent(suite)}`;
    const largeur = 500;
    const hauteur = 640;
    const gauche = Math.max(0, window.screenX + (window.outerWidth - largeur) / 2);
    const haut = Math.max(0, window.screenY + (window.outerHeight - hauteur) / 2);
    const ouverte = window.open(
      url,
      "delibera-google",
      `popup,width=${largeur},height=${hauteur},left=${gauche},top=${haut}`,
    );
    if (!ouverte) {
      // Fenêtre bloquée : la page entière part chez Google (Route Handler, pas une page Next.js).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- voir ci-dessus
      window.location.assign(url);
      return;
    }
    fenetre.current = ouverte;
    setEnCours(true);
  }, [suite]);

  const annuler = useCallback(() => {
    fenetre.current?.close();
    fenetre.current = null;
    setEnCours(false);
  }, []);

  return { enCours, demarrer, annuler };
}

/**
 * Logo « G » de Google : le bouton doit utiliser le logo officiel, sans le redessiner (règles de
 * marque Google Identity, annotation de la maquette). Ses couleurs sont celles de la marque.
 */
export function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="16" height="16" aria-hidden focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Écran d'attente pendant que la personne se connecte dans la fenêtre Google. */
export function EcranGoogleEnCours({ onAnnuler }: { onAnnuler: () => void }) {
  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      <EnTeteEcran titre="Connexion avec Google" icone={<RefreshCw className="animate-spin" />}>
        <p>
          Terminez la connexion dans la fenêtre Google. Si votre école l’exige, un code de
          vérification vous sera ensuite demandé.
        </p>
      </EnTeteEcran>
      <Button variant="ghost" className="self-center" onClick={onAnnuler}>
        ← Annuler
      </Button>
    </div>
  );
}
