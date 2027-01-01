import "server-only";

import { cookies, headers } from "next/headers";

import { config } from "@/lib/config";

import {
  COOKIE_ACCES,
  COOKIE_ETAPE,
  cookiesDeSession,
  cookiesEffaces,
  optionsCookie,
  type JetonsSession,
} from "./cookies";
import {
  adresseGenerale,
  alignerSurEcole,
  codeEcoleDeLHote,
  porteeCookies,
  hoteDeLaRequete,
} from "./ecole-hote";

/** Durée de l'étape de connexion si l'API ne la précise pas (jeton d'étape de 5 min). */
const DUREE_ETAPE_PAR_DEFAUT_S = 5 * 60;

/** Adresse de la requête en cours : nom d'hôte, école de l'adresse, domaine des cookies. */
export async function adresseCourante(): Promise<{
  hote: string | undefined;
  codeEcole: string | undefined;
  domaineCookies: string | undefined;
  cookieRenouvellement: string;
  protocole: string;
}> {
  const enTetes = await headers();
  const hote = hoteDeLaRequete(enTetes);
  const portee = porteeCookies(hote, config.domaine);
  return {
    hote,
    codeEcole: codeEcoleDeLHote(hote, config.domaine),
    domaineCookies: portee.domaine,
    cookieRenouvellement: portee.renouvellement,
    protocole: enTetes.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http",
  };
}

/**
 * Ouvre (ou remplace) la session : à appeler depuis une Server Function, après une connexion
 * réussie. Sur l'adresse d'une école (décision 0053 de l'API), la session est d'abord alignée sur
 * cette école. Renvoie l'adresse générale si le compte n'a pas accès à l'école de l'adresse : la
 * session reste ouverte sur son école, et l'accueil général l'y conduit.
 */
export async function ouvrirSession(jetons: JetonsSession): Promise<string | undefined> {
  const adresse = await adresseCourante();
  let session = jetons;
  let refus: string | undefined;
  if (adresse.codeEcole && !config.sessionFictive) {
    const alignement = await alignerSurEcole(
      config.apiUrl,
      jetons.jetonAcces,
      adresse.codeEcole,
      config.delaiApi,
    );
    if (alignement.statut === "change") {
      session = { ...jetons, jetonAcces: alignement.jetonAcces, expireDans: alignement.expireDans };
    } else if (alignement.statut === "inaccessible") {
      refus = adresseGenerale(adresse.protocole, config.domaine, config.basePath);
    }
  }
  const magasin = await cookies();
  for (const c of cookiesDeSession(session, {
    basePath: config.basePath,
    secure: config.cookiesSecurises,
    dureeRenouvellement: config.dureeRenouvellement,
    domaine: adresse.domaineCookies,
    nomRenouvellement: adresse.cookieRenouvellement,
  })) {
    magasin.set(c.name, c.value, c.options);
  }
  magasin.delete({ name: COOKIE_ETAPE, path: config.basePath || "/" });
  return refus;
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
  const { domaineCookies, cookieRenouvellement } = await adresseCourante();
  for (const c of cookiesEffaces(config.basePath, domaineCookies, cookieRenouvellement)) {
    magasin.set(c.name, c.value, c.options);
  }
}

export async function jetonAcces(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_ACCES)?.value;
}

export async function jetonRenouvellement(): Promise<string | undefined> {
  const { cookieRenouvellement } = await adresseCourante();
  return (await cookies()).get(cookieRenouvellement)?.value;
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
