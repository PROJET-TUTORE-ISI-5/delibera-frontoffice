import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import { dateUtc } from "../etape";
import { heureDans, libelleDerniereConnexion } from "../utilisateurs/libelles";
import type { SessionReponse } from "./types";

/**
 * Textes de l'écran « Mon compte » (maquette Figma « Mon compte »). Fonctions pures, partagées par
 * les composants, les Server Functions et les tests.
 */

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
export function libelleAppareil(userAgent: string | null | undefined): string {
  if (!userAgent) return "Appareil inconnu";
  const navigateur = NAVIGATEURS.find(([motif]) => motif.test(userAgent))?.[1];
  const systeme = SYSTEMES.find(([motif]) => motif.test(userAgent))?.[1];
  const parties = [navigateur, systeme].filter(Boolean);
  return parties.length > 0 ? parties.join(" · ") : "Appareil inconnu";
}

function minuscule(texte: string): string {
  return texte.charAt(0).toLowerCase() + texte.slice(1);
}

/**
 * Ligne d'aide sous l'appareil (maquette) : « Cet appareil · depuis aujourd’hui, 08:05 » pour la
 * session courante, « Depuis hier, 17:40 · dernière activité aujourd’hui, 08:10 » pour une autre.
 */
export function detailSession(
  session: Pick<SessionReponse, "ouverteLe" | "derniereActivite" | "courante">,
  maintenant: Date,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const depuis = minuscule(libelleDerniereConnexion(session.ouverteLe, maintenant, fuseau));
  if (session.courante) return `Cet appareil · depuis ${depuis}`;
  const activite = minuscule(
    libelleDerniereConnexion(session.derniereActivite, maintenant, fuseau),
  );
  return `Depuis ${depuis} · dernière activité ${activite}`;
}

/** Nombre de sessions fermées, pour la notification. */
export function messageSessionsFermees(nombre: number): string {
  if (nombre <= 0) return "Aucune autre session n’était ouverte.";
  return nombre === 1
    ? "1 autre session a été fermée."
    : `${nombre} autres sessions ont été fermées.`;
}

/**
 * Compte verrouillé (423 COMPTE_VERROUILLE) : trop de mots de passe actuels ou de codes faux.
 * `verrouilleJusqua` est en UTC, parfois sans fuseau (LocalDateTime de l'API).
 */
export function messageVerrouillage(verrouilleJusqua: unknown, fuseau = FUSEAU_PAR_DEFAUT): string {
  const heure = heureDans(dateUtc(verrouilleJusqua), fuseau);
  return heure
    ? `Trop d’essais : votre compte est verrouillé jusqu’à ${heure}. Réessayez ensuite.`
    : "Trop d’essais : votre compte est verrouillé pour quelques minutes. Réessayez ensuite.";
}
