import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { appelerApi, appelerApiAvecEnTetes, type ReponseApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES, suiteSure } from "@/lib/routes";

import { ecranDeRefus, enTetesNavigateur, poursuivreConnexion } from "./connexion";
import { COOKIE_ISSUE_GOOGLE } from "./serveur";
import {
  CODES_SECURITE,
  type AutorisationGoogle,
  type ConnexionReponse,
  type IssueGoogleAffichee,
} from "./types";

/**
 * Connexion avec Google (OAuth 2.0, code d'autorisation), menée côté serveur : le navigateur ne voit
 * ni le code ni les jetons. L'API échange le code auprès de Google et rattache l'adresse à un
 * compte. Contrat attendu : [Proposition] (SPEC.md du module, « Contrat de l'API »).
 *
 *   fenêtre Google -> /connexion/google (debuter) -> Google -> /connexion/google/retour (terminer)
 *                  -> /connexion/google/termine?vers=… (prévient la fenêtre de connexion)
 */

/** Cookie qui relie le départ vers Google au retour (paramètre state) et garde la page demandée. */
const COOKIE_ETAT_GOOGLE = "delibera_google";
const DUREE_ETAT_S = 10 * 60;
const DUREE_ISSUE_S = 60;
const ORIGINE_GOOGLE = "https://accounts.google.com/";

/** Origine publique du client web (derrière Nginx : en-têtes X-Forwarded-*). */
function origine(request: NextRequest): string {
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
    request.nextUrl.protocol.replace(":", "");
  const hote =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    request.headers.get("host") ??
    request.nextUrl.host;
  return `${proto}://${hote}`;
}

function adresseRetour(request: NextRequest): string {
  return `${origine(request)}${config.basePath}${ROUTES.retourGoogle}`;
}

/**
 * Cookie de l'échange : SameSite=Lax (et non Strict), car le retour de Google est une navigation
 * venue d'un autre site. httpOnly, limité au client web, 10 minutes.
 */
function optionsEchange(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.cookiesSecurises,
    path: config.basePath || "/",
    maxAge,
  };
}

function encoder(valeur: unknown): string {
  return Buffer.from(JSON.stringify(valeur), "utf8").toString("base64url");
}

/** Fin de l'échange : la fenêtre Google indique à la page de connexion où aller. */
function terminer(request: NextRequest, vers: string, issue?: IssueGoogleAffichee): NextResponse {
  const url = new URL(`${config.basePath}${ROUTES.finGoogle}`, origine(request));
  url.searchParams.set("vers", vers);
  const reponse = NextResponse.redirect(url);
  reponse.cookies.set(COOKIE_ETAT_GOOGLE, "", optionsEchange(0));
  if (issue)
    reponse.cookies.set(COOKIE_ISSUE_GOOGLE, encoder(issue), optionsEchange(DUREE_ISSUE_S));
  return reponse;
}

/** GET /connexion/google?suite=… : départ vers la page de consentement de Google. */
export async function debuterConnexionGoogle(request: NextRequest): Promise<NextResponse> {
  const suite = suiteSure(request.nextUrl.searchParams.get("suite"));
  let autorisation: AutorisationGoogle;
  try {
    autorisation = await appelerApi<AutorisationGoogle>("/auth/google/autorisation", {
      methode: "POST",
      jeton: null,
      corps: { redirection: adresseRetour(request) },
    });
  } catch {
    return terminer(request, ROUTES.connexion, { type: "echec" });
  }
  if (!autorisation.url?.startsWith(ORIGINE_GOOGLE) || !autorisation.etat) {
    return terminer(request, ROUTES.connexion, { type: "echec" });
  }
  const reponse = NextResponse.redirect(autorisation.url);
  reponse.cookies.set(
    COOKIE_ETAT_GOOGLE,
    encoder({ etat: autorisation.etat, suite }),
    optionsEchange(DUREE_ETAT_S),
  );
  return reponse;
}

function lireEchange(request: NextRequest): { etat: string; suite: string } | undefined {
  const valeur = request.cookies.get(COOKIE_ETAT_GOOGLE)?.value;
  if (!valeur) return undefined;
  try {
    const echange = JSON.parse(Buffer.from(valeur, "base64url").toString("utf8")) as {
      etat?: unknown;
      suite?: unknown;
    };
    if (typeof echange.etat !== "string") return undefined;
    return { etat: echange.etat, suite: suiteSure(String(echange.suite ?? "")) };
  } catch {
    return undefined;
  }
}

/** GET /connexion/google/retour?code=…&state=… : échange du code par l'API, ouverture de session. */
export async function terminerConnexionGoogle(request: NextRequest): Promise<NextResponse> {
  const parametres = request.nextUrl.searchParams;
  const echange = lireEchange(request);

  // La personne a refermé ou refusé le consentement : retour simple au formulaire.
  if (parametres.get("error")) return terminer(request, ROUTES.connexion);

  const code = parametres.get("code");
  if (!echange || !code || parametres.get("state") !== echange.etat) {
    return terminer(request, ROUTES.connexion, { type: "echec" });
  }

  let resultat: ReponseApi<ConnexionReponse>;
  try {
    resultat = await appelerApiAvecEnTetes<ConnexionReponse>("/auth/google/connexion", {
      methode: "POST",
      jeton: null,
      corps: { code, redirection: adresseRetour(request) },
      enTetes: enTetesNavigateur(request.headers),
    });
  } catch (erreur) {
    if (estErreurApi(erreur)) {
      if (erreur.code === CODES_SECURITE.COMPTE_GOOGLE_NON_RATTACHE) {
        const email = erreur.probleme.email;
        return terminer(request, ROUTES.connexion, {
          type: "non-rattache",
          email: typeof email === "string" ? email : "",
        });
      }
      const ecran = ecranDeRefus(erreur);
      if (ecran && (ecran.type === "desactive" || ecran.type === "suspendue")) {
        return terminer(request, ROUTES.connexion, ecran);
      }
    }
    return terminer(request, ROUTES.connexion, { type: "echec" });
  }

  const vers = await poursuivreConnexion(resultat.donnees, resultat.enTetes, echange.suite);
  return vers ? terminer(request, vers) : terminer(request, ROUTES.connexion, { type: "echec" });
}
