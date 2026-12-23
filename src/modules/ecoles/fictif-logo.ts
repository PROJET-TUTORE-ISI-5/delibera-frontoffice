import "server-only";

import { reponseProbleme } from "@/lib/api/probleme";

import {
  ecolesFictives,
  idEcoleSessionFictive,
  journaliserFictif,
  versEcoleCouranteFictive,
} from "./fictif";
import { controlerLogo, estRefusLogo, MESSAGES_LOGO, type TypeLogo } from "./logo-controle";

/**
 * Logo des écoles en session fictive (décision 0034 de l'API), joué par le relais : mêmes routes,
 * mêmes contrôles (sans nettoyage du SVG, servi sous la même politique stricte), mêmes réponses.
 */

type LogoFictif = { contenu: Uint8Array; type: TypeLogo };

const memoire = globalThis as typeof globalThis & {
  __delibera_logos_fictifs?: Map<number, LogoFictif>;
};

function logos(): Map<number, LogoFictif> {
  memoire.__delibera_logos_fictifs ??= new Map();
  return memoire.__delibera_logos_fictifs;
}

export function aUnLogoFictif(ecoleId: number): boolean {
  return logos().has(ecoleId);
}

export function reinitialiserLogosFictifs() {
  logos().clear();
}

/** Réponse du relais pour /v1/ecoles/courante/logo et /v1/ecoles/{id}/logo, sinon `undefined`. */
export async function reponseLogoFictive(
  methode: string,
  chemin: string[],
  corps: () => Promise<FormData>,
): Promise<Response | undefined> {
  if (chemin.length !== 4 || chemin[1] !== "ecoles" || chemin[3] !== "logo") return undefined;
  const courante = chemin[2] === "courante";
  const id = courante ? idEcoleSessionFictive() : Number(chemin[2]);
  const ecole = ecolesFictives().find((e) => e.id === id);
  if (!ecole) return introuvable();
  const vue = () =>
    Response.json(
      courante ? versEcoleCouranteFictive(ecole) : { ...ecole, logo: aUnLogoFictif(ecole.id) },
    );

  if (methode === "GET") {
    const logo = logos().get(id);
    if (!logo) return introuvable();
    return new Response(logo.contenu as BodyInit, {
      headers: {
        "content-type": logo.type,
        "cache-control": "no-cache, private",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  }
  if (methode === "DELETE") {
    if (logos().delete(id)) journaliserFictif(id, "Logo retiré");
    return vue();
  }
  if (methode === "PUT") {
    const fichier = (await corps()).get("fichier");
    if (!(fichier instanceof Blob)) {
      return reponseProbleme({
        status: 400,
        title: "Fichier absent",
        detail: "Joignez un fichier.",
      });
    }
    const contenu = new Uint8Array(await fichier.arrayBuffer());
    const resultat = controlerLogo(contenu);
    if (estRefusLogo(resultat)) {
      return reponseProbleme({
        status: 422,
        code: resultat,
        title: "Règle métier non respectée",
        detail: MESSAGES_LOGO[resultat],
      });
    }
    logos().set(id, { contenu, type: resultat });
    journaliserFictif(id, `Logo déposé (${fichier instanceof File ? fichier.name : "logo"})`);
    return vue();
  }
  return undefined;
}

function introuvable(): Response {
  return reponseProbleme({
    status: 404,
    code: "RESSOURCE_INTROUVABLE",
    title: "Ressource introuvable",
    detail: "Aucun logo n’est déposé.",
  });
}
