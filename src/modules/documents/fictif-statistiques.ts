import "server-only";

import { deliberationsFictives, situationsFictives } from "@/modules/deliberation/fictif";
import { ETATS_DECISION, type SituationVue } from "@/modules/deliberation/types";
import { filieresFictives } from "@/modules/referentiel/fictif";

import { xlsxFictif } from "./formats-fictifs";
import { taux } from "./statistiques";
import type { FiltresStatistiques, LigneStatistiques, Statistiques } from "./types";

/**
 * Statistiques de la session fictive, calculées comme l'API (CalculStatistiques) sur les
 * délibérations fictives lancées : résultats retenus, sans recalcul, sans donnée nominative.
 */

type Groupe = {
  deliberationId: number | null;
  annee: string | null;
  niveau: string | null;
  filiere: string | null;
  provisoire: boolean;
  situations: SituationVue[];
};

function ligne(g: Groupe): LigneStatistiques {
  const repartition: LigneStatistiques["repartition"] = {};
  for (const s of g.situations) repartition[s.etatRetenu] = (repartition[s.etatRetenu] ?? 0) + 1;
  const effectif = g.situations.length;
  const deliberes = effectif - (repartition.A_DELIBERER ?? 0);
  const admis = (repartition.ADMIS ?? 0) + (repartition.ADMIS_APRES_RATTRAPAGE ?? 0);
  return {
    deliberationId: g.deliberationId,
    annee: g.annee,
    niveau: g.niveau,
    filiere: g.filiere,
    provisoire: g.provisoire,
    effectif,
    deliberes,
    admis,
    tauxAdmission: taux(admis, deliberes),
    repartition,
    decisionsJury: g.situations.filter((s) => s.etatDecide !== null).length,
  };
}

export function statistiquesFictives(filtres: FiltresStatistiques): Statistiques {
  const codeFiliere = filtres.filiereId
    ? (filieresFictives().find((f) => f.id === filtres.filiereId)?.code ?? "")
    : null;
  const deliberations = deliberationsFictives({
    anneeId: filtres.anneeId,
    niveauId: filtres.niveauId,
  })
    .filter((d) => d.statut !== "EN_PREPARATION")
    .sort((a, b) => a.anneeCode.localeCompare(b.anneeCode) || a.niveauId - b.niveauId);
  const parNiveau: LigneStatistiques[] = [];
  const parFiliere: LigneStatistiques[] = [];
  const toutes: SituationVue[] = [];
  let provisoire = false;
  for (const d of deliberations) {
    const retenues = situationsFictives(d.id).filter(
      (s) => codeFiliere === null || s.filiere === codeFiliere,
    );
    const enCours = d.statut !== "CLOTUREE";
    provisoire ||= enCours;
    toutes.push(...retenues);
    const base = { deliberationId: d.id, annee: d.anneeCode, niveau: d.niveauCode };
    parNiveau.push(ligne({ ...base, filiere: null, provisoire: enCours, situations: retenues }));
    const filieres = [...new Set(retenues.map((s) => s.filiere ?? ""))].sort();
    for (const f of filieres) {
      const situations = retenues.filter((s) => (s.filiere ?? "") === f);
      parFiliere.push(ligne({ ...base, filiere: f || null, provisoire: enCours, situations }));
    }
  }
  const synthese = ligne({
    deliberationId: null,
    annee: null,
    niveau: null,
    filiere: null,
    provisoire,
    situations: toutes,
  });
  return { provisoire, synthese, parNiveau, parFiliere };
}

const ENTETE = ["Année", "Niveau", "Filière", "Effectif", "Délibérés", "Admis", "Taux (%)"];

function rangee(l: LigneStatistiques): (string | number)[] {
  return [
    l.annee ?? "Toutes",
    l.niveau ?? "Tous",
    l.filiere ?? "",
    l.effectif,
    l.deliberes,
    l.admis,
    l.tauxAdmission ?? "",
    ...ETATS_DECISION.map((e) => l.repartition[e] ?? 0),
  ];
}

/** Classeur fictif : « Synthèse », « Par niveau », « Par filière » (sans les décisions du jury). */
export function exportStatistiquesFictif(filtres: FiltresStatistiques): Uint8Array {
  const stats = statistiquesFictives(filtres);
  const entete = [...ENTETE, ...ETATS_DECISION];
  return xlsxFictif([
    { nom: "Synthèse", lignes: [entete, rangee(stats.synthese)] },
    { nom: "Par niveau", lignes: [entete, ...stats.parNiveau.map(rangee)] },
    { nom: "Par filière", lignes: [entete, ...stats.parFiliere.map(rangee)] },
  ]);
}
