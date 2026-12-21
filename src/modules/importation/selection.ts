import type { ApercuImport } from "./types";

/**
 * Calculs d'affichage de l'étape 3, sur les seules données de l'aperçu : le client ne contrôle
 * aucune ligne, l'API recontrôle tout à la validation.
 */

/** Plus grand numéro de ligne d'un fichier : en-tête (ligne 1) + lignes de données. */
export function derniereLigne(apercu: Pick<ApercuImport, "nbLignes">): number {
  return apercu.nbLignes + 1;
}

/**
 * Lit les numéros saisis (« 45, 102-104 ») ; rend les numéros valides et les morceaux refusés
 * (hors du fichier, ligne d'en-tête, texte, plage inversée ou trop longue).
 */
export function lireNumeros(saisie: string, max: number): { numeros: number[]; refuses: string[] } {
  const numeros = new Set<number>();
  const refuses: string[] = [];
  for (const brut of saisie.split(/[\s,;]+/)) {
    const morceau = brut.trim();
    if (!morceau) continue;
    const plage = /^(\d+)-(\d+)$/.exec(morceau);
    const seul = /^\d+$/.exec(morceau);
    const debut = plage ? Number(plage[1]) : seul ? Number(morceau) : NaN;
    const fin = plage ? Number(plage[2]) : debut;
    if (!Number.isInteger(debut) || debut < 2 || fin > max || fin < debut || fin - debut > 5000) {
      refuses.push(morceau);
      continue;
    }
    for (let n = debut; n <= fin; n++) numeros.add(n);
  }
  return { numeros: [...numeros].sort((a, b) => a - b), refuses };
}

/** Lignes en anomalie (jamais importées), sans doublon. */
export function lignesEnAnomalie(apercu: Pick<ApercuImport, "anomalies">): Set<number> {
  return new Set(apercu.anomalies.map((a) => a.ligne).filter((l) => l > 1));
}

/** Synthèse de l'étape 3 : lignes lues, en anomalie, exclues (hors anomalies), à importer. */
export function synthese(
  apercu: Pick<ApercuImport, "nbLignes" | "anomalies">,
  exclues: readonly number[],
) {
  const anomalies = lignesEnAnomalie(apercu);
  const exclusUtiles = new Set(exclues.filter((n) => !anomalies.has(n)));
  const aImporter = Math.max(0, apercu.nbLignes - anomalies.size - exclusUtiles.size);
  return {
    lues: apercu.nbLignes,
    enAnomalie: anomalies.size,
    exclues: exclusUtiles.size,
    aImporter,
  };
}

/** Correspondance identique à celle de l'aperçu : on envoie alors une correspondance vide. */
export function correspondanceModifiee(
  proposee: Record<string, string>,
  choisie: Record<string, string>,
): boolean {
  const cles = new Set([...Object.keys(proposee), ...Object.keys(choisie)]);
  return [...cles].some((c) => (proposee[c] ?? "") !== (choisie[c] ?? ""));
}

/** Aperçu périmé (24 heures) : la validation échouerait (404). */
export function estExpire(expireLe: string, maintenant: Date = new Date()): boolean {
  const fin = Date.parse(expireLe.endsWith("Z") ? expireLe : `${expireLe}Z`);
  return Number.isFinite(fin) && fin <= maintenant.getTime();
}
