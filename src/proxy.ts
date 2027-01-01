import { NextResponse, type NextRequest } from "next/server";

import { COOKIE_LANGUE, estLangue, langueDeLaRequete } from "@/i18n/langues";
import { config as reglages } from "@/lib/config";
import {
  estRoutePublique,
  estRoutePubliqueEtudiant,
  estRouteEtudiant,
  estRouteVisiteur,
  ROUTES,
} from "@/lib/routes";
import {
  COOKIE_ACCES,
  cookiesDeSession,
  cookiesEffaces,
  remplacerCookies,
} from "@/lib/session/cookies";
import {
  adresseGenerale,
  adresseSansEcole,
  alignerSurEcole,
  codeEcoleDeLHote,
  estAdresseConsole,
  porteeCookies,
  hoteDeLaRequete,
} from "@/lib/session/ecole-hote";
import {
  COOKIE_ETUDIANT_ACCES,
  COOKIE_ETUDIANT_RENOUVELLEMENT,
  cookiesEtudiant,
  renouvelerEtudiant,
} from "@/lib/session/etudiant";
import { origineClient } from "@/lib/session/origine";
import { renouvelerJetons } from "@/lib/session/renouvellement";

/**
 * Garde de navigation (Next.js 16 : « proxy », ex-middleware).
 *  - page protégée sans session : redirection vers /connexion?suite=<page demandée> ;
 *  - jeton d'accès expiré mais jeton de renouvellement présent : renouvellement transparent, puis
 *    la page est rendue avec les nouveaux cookies ;
 *  - visiteur sans session sur l'accueil : page d'accueil publique (/bienvenue) ;
 *  - utilisateur déjà connecté sur /connexion ou /bienvenue : retour à l'accueil ;
 *  - toute page rendue est réécrite en interne vers /{langue}/… (décision 0019) : la langue vient
 *    du cookie DELIBERA_LANGUE, sinon de l'en-tête Accept-Language, sinon c'est le français ;
 *  - sur l'adresse d'une école (décision 0053 de l'API), le jeton renouvelé est aligné sur cette
 *    école ; un compte qui n'y a pas accès est conduit à l'accueil général ;
 *  - une adresse `<nom>.<domaine>` sans école active (nom invalide, code inconnu ou suspendu)
 *    renvoie vers l'adresse générale, quelle que soit la page.
 *
 * Ce n'est qu'un confort de navigation : l'API vérifie chaque requête (algorithme A8). Les appels
 * du navigateur passent par le relais src/app/api/[...chemin]/route.ts, exclu d'ici, qui gère sa
 * propre session.
 */
export async function proxy(request: NextRequest) {
  const chemin = cheminSansLangue(request.nextUrl.pathname);
  const publique = estRoutePublique(chemin);

  if (reglages.sessionFictive) return poursuivre(request);

  if (reglages.domaine) {
    const hote = hoteDeLaRequete(request.headers, request.nextUrl);
    if (await adresseSansEcole(hote, reglages.domaine, reglages.apiUrl, reglages.delaiApi)) {
      const protocole = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      return NextResponse.redirect(
        adresseGenerale(protocole || request.nextUrl.protocol, reglages.domaine, reglages.basePath),
      );
    }
  }

  if (estRouteEtudiant(chemin)) return gardeEtudiant(request, chemin);

  const portee = porteeCookies(hoteDeLaRequete(request.headers, request.nextUrl), reglages.domaine);
  const acces = request.cookies.get(COOKIE_ACCES)?.value;
  const renouvellement = request.cookies.get(portee.renouvellement)?.value;

  if (acces) {
    if (estRouteVisiteur(chemin)) return rediriger(request, ROUTES.accueil);
    return poursuivre(request);
  }

  if (renouvellement) {
    const issue = await renouvelerJetons(
      reglages.apiUrl,
      renouvellement,
      reglages.delaiApi,
      origineClient(request.headers, request.nextUrl),
    );
    // Un autre onglet vient de renouveler : ses cookies sont les bons, on recharge la page avec.
    if (issue.statut === "concurrent") {
      return NextResponse.redirect(request.nextUrl.clone());
    }
    if (issue.statut === "renouvele") {
      const hote = hoteDeLaRequete(request.headers, request.nextUrl);
      const code = codeEcoleDeLHote(hote, reglages.domaine);
      let jetons = issue.jetons;
      let refus = false;
      if (code) {
        const alignement = await alignerSurEcole(
          reglages.apiUrl,
          jetons.jetonAcces,
          code,
          reglages.delaiApi,
        );
        if (alignement.statut === "change") {
          jetons = {
            ...jetons,
            jetonAcces: alignement.jetonAcces,
            expireDans: alignement.expireDans,
          };
        }
        refus = alignement.statut === "inaccessible";
      }
      const nouveaux = cookiesDeSession(jetons, {
        basePath: reglages.basePath,
        secure: reglages.cookiesSecurises,
        dureeRenouvellement: reglages.dureeRenouvellement,
        domaine: portee.domaine,
        nomRenouvellement: portee.renouvellement,
      });
      if (refus) {
        // Pas d'accès à l'école de cette adresse : la session reste, l'accueil général y conduit.
        const protocole = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
        const reponse = NextResponse.redirect(
          adresseGenerale(
            protocole || request.nextUrl.protocol,
            reglages.domaine,
            reglages.basePath,
          ),
        );
        // Seul le renouvellement, partagé, est gardé : l'accès porte une autre école.
        for (const c of nouveaux) {
          if (c.name === portee.renouvellement) reponse.cookies.set(c.name, c.value, c.options);
        }
        return reponse;
      }
      // La page rendue maintenant doit déjà voir les nouveaux jetons.
      const enTetes = new Headers(request.headers);
      enTetes.set(
        "cookie",
        remplacerCookies(
          request.cookies.getAll(),
          Object.fromEntries(nouveaux.map((c) => [c.name, c.value])),
        ),
      );
      const reponse = estRouteVisiteur(chemin)
        ? rediriger(request, ROUTES.accueil)
        : poursuivre(request, enTetes);
      for (const c of nouveaux) reponse.cookies.set(c.name, c.value, c.options);
      return reponse;
    }
  }

  if (publique) {
    const reponse = poursuivre(request);
    if (renouvellement) effacerSession(reponse, request);
    return reponse;
  }

  const suite = `${chemin}${request.nextUrl.search}`;
  // Sur la console (décision 0054 de l'API), pas de page d'accueil publique : la connexion.
  const surConsole = estAdresseConsole(
    hoteDeLaRequete(request.headers, request.nextUrl),
    reglages.domaine,
  );
  const reponse =
    chemin === ROUTES.accueil
      ? rediriger(request, surConsole ? ROUTES.connexion : ROUTES.bienvenue)
      : rediriger(request, ROUTES.connexion, suite);
  if (renouvellement) effacerSession(reponse, request);
  return reponse;
}

/**
 * Espace étudiant (décision 0048 de l'API) : même principe avec ses propres cookies. La session
 * du personnel n'y ouvre rien, et inversement.
 */
async function gardeEtudiant(request: NextRequest, chemin: string) {
  if (request.cookies.get(COOKIE_ETUDIANT_ACCES)?.value) return poursuivre(request);
  const publique = estRoutePubliqueEtudiant(chemin);
  const renouvellement = request.cookies.get(COOKIE_ETUDIANT_RENOUVELLEMENT)?.value;
  if (renouvellement) {
    const jetons = await renouvelerEtudiant(reglages.apiUrl, renouvellement, reglages.delaiApi);
    if (jetons) {
      const nouveaux = cookiesEtudiant(jetons, {
        basePath: reglages.basePath,
        secure: reglages.cookiesSecurises,
        dureeRenouvellement: reglages.dureeRenouvellement,
      });
      const enTetes = new Headers(request.headers);
      enTetes.set(
        "cookie",
        remplacerCookies(
          request.cookies.getAll(),
          Object.fromEntries(nouveaux.map((c) => [c.name, c.value])),
        ),
      );
      const reponse = poursuivre(request, enTetes);
      for (const c of nouveaux) reponse.cookies.set(c.name, c.value, c.options);
      return reponse;
    }
  }
  const reponse = publique
    ? poursuivre(request)
    : rediriger(request, ROUTES.connexionEtudiant, `${chemin}${request.nextUrl.search}`);
  if (renouvellement) {
    reponse.cookies.set(COOKIE_ETUDIANT_RENOUVELLEMENT, "", {
      path: reglages.basePath || "/",
      maxAge: 0,
    });
  }
  return reponse;
}

/**
 * La page est rendue sous le segment [locale] : l'URL du navigateur ne change pas. `enTetes`
 * remplace les en-têtes de la requête (cookies de session renouvelés).
 */
/**
 * Chemin vu par l'utilisateur. En production, le proxy repasse sur la requête qu'il a réécrite
 * (/connexion → /fr/connexion) : sans retirer la langue, /fr/connexion passerait pour une page
 * protégée et renverrait vers la connexion, en boucle.
 */
export function cheminSansLangue(chemin: string): string {
  const [, premier, ...reste] = chemin.split("/");
  return estLangue(premier) ? `/${reste.join("/")}` : chemin;
}

function poursuivre(request: NextRequest, enTetes?: Headers) {
  // Déjà réécrite vers /{langue}/… : ne pas préfixer une seconde fois.
  if (cheminSansLangue(request.nextUrl.pathname) !== request.nextUrl.pathname) {
    return NextResponse.next(enTetes ? { request: { headers: enTetes } } : undefined);
  }
  const langue = langueDeLaRequete(
    request.cookies.get(COOKIE_LANGUE)?.value,
    request.headers.get("accept-language"),
  );
  const url = request.nextUrl.clone();
  const chemin = url.pathname;
  url.pathname = chemin === "/" ? `/${langue}` : `/${langue}${chemin}`;
  return NextResponse.rewrite(
    cibleInterne(request, url.href),
    enTetes ? { request: { headers: enTetes } } : undefined,
  );
}

/**
 * Cible d'une réécriture, sur l'origine exacte que le serveur Next se donne pour la requête
 * (`<protocole>://<HOSTNAME>:<PORT>`, le protocole suivant X-Forwarded-Proto).
 *
 * Next ne traite la réécriture comme interne que si ces origines sont égales. Sinon, il relaie la
 * requête vers lui-même comme vers un site externe, et il omet l'en-tête `x-nextjs-rewritten-path`.
 * Le routeur du navigateur prend alors le premier segment de l'URL visible pour la langue
 * (`[locale]` = « audit », puis « statistiques »…), et toute la coquille est recréée à chaque clic.
 *
 * Derrière Nginx, le protocole de nextUrl suit X-Forwarded-Proto (https). La cible est donc
 * reconstruite sur HOSTNAME et PORT, que le serveur autonome utilise aussi.
 *
 * Next normalise une adresse de boucle locale (127.x, ::1) en « localhost » dans la cible, mais pas
 * dans sa propre origine : avec HOSTNAME=127.0.0.1, les deux ne sont jamais égales, et une cible en
 * https serait relayée vers un serveur qui ne parle que http (EPROTO, erreur 500). D'où
 * HOSTNAME=localhost dans deploy/compose.prod.yaml. Dans ce cas, comme sans HOSTNAME/PORT ou hors
 * production, la cible reste en http, sur l'hôte de nextUrl : c'est l'ancien comportement, qui
 * fonctionne mais recrée la coquille à chaque navigation.
 */
export function cibleInterne(
  request: NextRequest,
  href: string,
  env: { NODE_ENV?: string; HOSTNAME?: string; PORT?: string } = process.env,
): URL {
  const cible = new URL(href);
  const https = request.headers.get("x-forwarded-proto")?.includes("https") ?? false;
  const bouclage = /^(127\.|::1$|\[::1\]$)/.test(env.HOSTNAME ?? "");
  if (env.NODE_ENV === "production" && env.HOSTNAME && env.PORT && !bouclage) {
    cible.protocol = https ? "https:" : "http:";
    cible.hostname = env.HOSTNAME.includes(":") ? `[${env.HOSTNAME}]` : env.HOSTNAME;
    cible.port = env.PORT;
  } else {
    cible.protocol = "http:";
  }
  return cible;
}

function rediriger(request: NextRequest, vers: string, suite?: string) {
  const url = request.nextUrl.clone();
  url.pathname = vers;
  url.search = "";
  if (suite) url.searchParams.set("suite", suite);
  return NextResponse.redirect(url);
}

function effacerSession(reponse: NextResponse, request: NextRequest) {
  const portee = porteeCookies(hoteDeLaRequete(request.headers, request.nextUrl), reglages.domaine);
  for (const c of cookiesEffaces(reglages.basePath, portee.domaine, portee.renouvellement)) {
    if (c.name === COOKIE_ACCES || c.name === portee.renouvellement) {
      reponse.cookies.set(c.name, c.value, c.options);
    }
  }
}

export const config = {
  // Ni le relais /api, ni la sonde /sante, ni les fichiers statiques.
  matcher: ["/", "/((?!api/|sante|_next/static|_next/image|favicon.ico|.*\\.[a-z0-9]+$).*)"],
};
