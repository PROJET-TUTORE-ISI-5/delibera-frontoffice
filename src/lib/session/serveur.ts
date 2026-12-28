import "server-only";

import { cookies } from "next/headers";

import { config } from "@/lib/config";

import {
  COOKIE_ACCES,
  COOKIE_ETAPE,
  COOKIE_RENOUVELLEMENT,
  cookiesDeSession,
  optionsCookie,
  type JetonsSession,
} from "./cookies";

/** Durée de l'étape de connexion si l'API ne la précise pas (jeton d'étape de 5 min). */
const DUREE_ETAPE_PAR_DEFAUT_S = 5 * 60;

/** Ouvre (ou remplace) la session : à appeler depuis une Server Function, après une connexion réussie. */
export async function ouvrirSession(jetons: JetonsSession): Promise<void> {
  const magasin = await cookies();
  for (const c of cookiesDeSession(jetons, {
    basePath: config.basePath,
    secure: config.cookiesSecurises,
    dureeRenouvellement: config.dureeRenouvellement,
  })) {
    magasin.set(c.name, c.value, c.options);
  }
  magasin.delete({ name: COOKIE_ETAPE, path: config.basePath || "/" });
}

/**
 * Remplace le seul jeton d'accès (changement d'école, décision 0044) : la session et son jeton de
 * renouvellement restent les mêmes.
 */
export async function remplacerJetonAcces(jetonAcces: string, expireDans: number): Promise<void> {
  const [acces] = cookiesDeSession(
    { jetonAcces, jetonRenouvellement: "", expireDans },
    {
      basePath: config.basePath,
      secure: config.cookiesSecurises,
      dureeRenouvellement: config.dureeRenouvellement,
    },
  );
  (await cookies()).set(acces.name, acces.value, acces.options);
}

/** Ferme la session côté navigateur (la révocation côté API est faite par deconnecter()). */
export async function fermerSession(): Promise<void> {
  const magasin = await cookies();
  for (const nom of [COOKIE_ACCES, COOKIE_RENOUVELLEMENT, COOKIE_ETAPE]) {
    magasin.delete({ name: nom, path: config.basePath || "/" });
  }
}

export async function jetonAcces(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_ACCES)?.value;
}

export async function jetonRenouvellement(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_RENOUVELLEMENT)?.value;
}

/**
 * Mémorise l'étape de connexion en cours (valeur opaque, encodée par le module securite), pour la
 * durée du jeton d'étape indiquée par l'API.
 */
export async function memoriserEtape(valeur: string, dureeS?: number): Promise<void> {
  const duree = dureeS && dureeS > 0 ? dureeS : DUREE_ETAPE_PAR_DEFAUT_S;
  (await cookies()).set(
    COOKIE_ETAPE,
    valeur,
    optionsCookie(config.basePath, config.cookiesSecurises, duree),
  );
}

export async function lireEtape(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_ETAPE)?.value;
}

/** Abandon de l'étape (« Changer », compte verrouillé, étape expirée). */
export async function oublierEtape(): Promise<void> {
  (await cookies()).delete({ name: COOKIE_ETAPE, path: config.basePath || "/" });
}
