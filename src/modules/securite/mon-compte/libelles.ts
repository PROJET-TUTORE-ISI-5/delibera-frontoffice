import type { TraducteurLibre } from "@/i18n/cles";
import { FUSEAU_PAR_DEFAUT, type Formatage } from "@/lib/format";

import { dateUtc } from "../etape";
import { heureDans, libelleDerniereConnexion } from "../utilisateurs/libelles";
import type { SessionReponse } from "./types";

/**
 * Textes de l'écran « Mon compte » (maquette Figma « Mon compte »). Fonctions pures, partagées par
 * les composants, les Server Functions et les tests ; textes du catalogue « securite.monCompte »
 * (décision 0019).
 */

const cle = (suite: string) => `securite.monCompte.${suite}` as never;

const NAVIGATEURS: readonly [RegExp, string][] = [
  [/Edg(A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];

const SYSTEMES: readonly [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

/**
 * Navigateur et système d'une session, d'après l'en-tête User-Agent enregistré à la connexion
 * (« Chrome · Windows »). Un en-tête absent ou illisible donne « Appareil inconnu ».
 */
export function libelleAppareil(t: TraducteurLibre, userAgent: string | null | undefined): string {
  if (!userAgent) return t(cle("appareilInconnu"));
  const navigateur = NAVIGATEURS.find(([motif]) => motif.test(userAgent))?.[1];
  const systeme = SYSTEMES.find(([motif]) => motif.test(userAgent))?.[1];
  const parties = [navigateur, systeme].filter(Boolean);
  return parties.length > 0 ? parties.join(" · ") : t(cle("appareilInconnu"));
}

function minuscule(texte: string): string {
  return texte.charAt(0).toLowerCase() + texte.slice(1);
}

/**
 * Ligne d'aide sous l'appareil (maquette) : « Cet appareil · depuis aujourd’hui, 08:05 » pour la
 * session courante, « Depuis hier, 17:40 · dernière activité aujourd’hui, 08:10 » pour une autre.
 */
export function detailSession(
  t: TraducteurLibre,
  f: Formatage,
  session: Pick<SessionReponse, "ouverteLe" | "derniereActivite" | "courante">,
  maintenant: Date,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const relatif = (iso: string | null | undefined) =>
    minuscule(libelleDerniereConnexion(t, f, iso, maintenant, fuseau));
  const depuis = relatif(session.ouverteLe);
  if (session.courante) return t(cle("cetAppareil"), { depuis } as never);
  return t(cle("autreSession"), { depuis, activite: relatif(session.derniereActivite) } as never);
}

/** Nombre de sessions fermées, pour la notification. */
export function messageSessionsFermees(t: TraducteurLibre, nombre: number): string {
  return t(cle("sessionsFermees"), { nombre: Math.max(0, nombre) } as never);
}

/**
 * Compte verrouillé (423 COMPTE_VERROUILLE) : trop de mots de passe actuels ou de codes faux.
 * `verrouilleJusqua` est en UTC, parfois sans fuseau (LocalDateTime de l'API).
 */
export function messageVerrouillage(
  t: TraducteurLibre,
  verrouilleJusqua: unknown,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const heure = heureDans(dateUtc(verrouilleJusqua), fuseau);
  return heure ? t(cle("verrouilleJusqua"), { heure } as never) : t(cle("verrouille"));
}
