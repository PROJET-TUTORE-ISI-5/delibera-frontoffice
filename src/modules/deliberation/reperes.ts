import type { TraducteurLibre } from "@/i18n/cles";
import type { Formatage } from "@/lib/format";
import type { ProcesVerbalVue } from "@/modules/documents/types";

import type { DeliberationVue, RegleFigee, StatutDeliberation } from "./types";

/**
 * Repères d'une délibération (lot C, décision 0033 de l'API) : seuils des règles figées, délai de
 * réclamation et dernier PV signé.
 */

/** Seuil des crédits annuels d'une règle figée. */
export type SeuilCredits = { filiere: string | null; seuil: number; seuilLimite: number | null };

/** Seuil de chaque règle figée qui conditionne les crédits annuels (« ≥ »). */
export function seuilsCredits(regles: readonly RegleFigee[]): SeuilCredits[] {
  const seuils: SeuilCredits[] = [];
  for (const r of regles) {
    const c = r.conditions?.find(
      (x) => x.variable === "CREDITS_ANNUELS" && x.operateur === "SUP_EGAL",
    );
    if (c) seuils.push({ filiere: r.filiere, seuil: c.valeur, seuilLimite: c.seuilLimite });
  }
  return seuils;
}

/** Seuil commun à toutes les règles, ou `undefined` s'ils diffèrent (ou s'il n'y en a pas). */
export function seuilCommun(regles: readonly RegleFigee[]): SeuilCredits | undefined {
  const seuils = seuilsCredits(regles);
  const premier = seuils[0];
  if (!premier) return undefined;
  const memes = seuils.every(
    (s) => s.seuil === premier.seuil && s.seuilLimite === premier.seuilLimite,
  );
  return memes ? { ...premier, filiere: null } : undefined;
}

function texteSeuil(t: TraducteurLibre, f: Formatage, s: SeuilCredits, unite: boolean): string {
  const valeurs = { seuil: f.formaterNombre(s.seuil) };
  const seuil = t(
    (unite ? "deliberation.reperes.seuilCredits" : "deliberation.reperes.seuil") as never,
    valeurs as never,
  );
  return s.seuilLimite === null
    ? seuil
    : t(
        "deliberation.reperes.seuilLimite" as never,
        { seuil, limite: f.formaterNombre(s.seuilLimite) } as never,
      );
}

/**
 * « seuil 45 crédits, seuil limite 42 » si toutes les règles l'ont ; sinon par filière
 * (« TC : seuil 45, seuil limite 42 · GI : seuil 50 ») ; `undefined` sans seuil connu.
 */
export function texteSeuils(
  t: TraducteurLibre,
  f: Formatage,
  regles: readonly RegleFigee[],
): string | undefined {
  const commun = seuilCommun(regles);
  if (commun) return texteSeuil(t, f, commun, true);
  const seuils = seuilsCredits(regles);
  if (seuils.length === 0) return undefined;
  return seuils
    .map((s) =>
      t(
        "deliberation.reperes.filiere" as never,
        {
          filiere: s.filiere ?? t("deliberation.reperes.autresFilieres" as never),
          seuil: texteSeuil(t, f, s, false),
        } as never,
      ),
    )
    .join(" · ");
}

/** Date du jour (AAAA-MM-JJ) dans le fuseau de l'école. */
export function aujourdhuiDans(fuseau: string, maintenant = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(maintenant);
}

/** « 2026-07-20 » → « 20/07/2026 », sans passer par un fuseau. */
export function dateCourte(jour: string): string {
  const [a, m, j] = jour.slice(0, 10).split("-");
  return `${j}/${m}/${a}`;
}

const JOUR_MS = 86_400_000;

/** Délai de réclamation, ou `undefined` avant la publication. */
export type EtatDelai = {
  /** Dernier jour de dépôt (AAAA-MM-JJ). */
  fin: string;
  jours: number | null;
  ouvert: boolean;
  /** Jours restants après aujourd'hui ; 0 le dernier jour. */
  restants: number;
};

export function etatDelai(d: DeliberationVue, aujourdhui: string): EtatDelai | undefined {
  if (!d.finDelaiReclamation) return undefined;
  const fin = d.finDelaiReclamation.slice(0, 10);
  const restants = Math.round((Date.parse(fin) - Date.parse(aujourdhui)) / JOUR_MS);
  return {
    fin,
    jours: d.delaiReclamationJours ?? null,
    ouvert: restants >= 0,
    restants: Math.max(0, restants),
  };
}

/** « Délai ouvert jusqu'au 20/07/2026 · 3 jours restants », ou délai clos. */
export function texteDelai(t: TraducteurLibre, e: EtatDelai): string {
  const date = dateCourte(e.fin);
  if (!e.ouvert) return t("deliberation.reperes.delaiClos" as never, { date } as never);
  const reste =
    e.restants === 0
      ? t("deliberation.reperes.dernierJour" as never)
      : t("deliberation.reperes.joursRestants" as never, { n: e.restants } as never);
  return t("deliberation.reperes.delaiOuvert" as never, { date, reste } as never);
}

/** Dernière version signée du PV, ou `undefined`. */
export function dernierPvSigne(
  pvs: readonly ProcesVerbalVue[] | null | undefined,
): ProcesVerbalVue | undefined {
  return [...(pvs ?? [])].filter((p) => p.dateSignature).sort((a, b) => b.version - a.version)[0];
}

/** Les versions sont figées dès l'ouverture de la séance (décision API 0041). */
export function versionsFigees(statut: StatutDeliberation): boolean {
  return statut !== "EN_PREPARATION" && statut !== "PRE_DELIBEREE";
}
