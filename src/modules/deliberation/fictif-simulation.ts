import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import { deliberationFictive, situationsFictives } from "./fictif";
import type { EtatDecision, SeuilSimule, SimulationDeliberation } from "./types";

/**
 * Simulation des seuils en session fictive (décision 0047 de l'API). Les règles fictives n'ont
 * qu'une condition sur les crédits annuels : la proposition simulée se déduit des crédits.
 */

const REEVALUES: EtatDecision[] = ["ADMIS", "ADMIS_APRES_RATTRAPAGE", "A_DELIBERER", "AJOURNE"];

export function simulationFictive(
  deliberationId: number,
  seuils: SeuilSimule[] = [],
): SimulationDeliberation {
  const d = deliberationFictive(deliberationId);
  if (d.statut !== "EN_SEANCE" && d.statut !== "ROUVERTE") {
    throw new ErreurApi({
      status: 422,
      code: "TRANSITION_INTERDITE",
      detail: "La simulation se fait pendant la séance.",
    });
  }
  const conditions = d.regles.flatMap((r) => r.conditions ?? []);
  for (const s of seuils) {
    if (!conditions.some((c) => c.id === s.conditionId)) {
      throw new ErreurApi({
        status: 422,
        code: "CONDITION_INCONNUE",
        detail: "Une condition simulée n'appartient pas aux règles figées.",
      });
    }
    if (s.seuilLimite !== null && s.seuilLimite >= s.valeur) {
      throw new ErreurApi({
        status: 422,
        code: "SEUIL_LIMITE_INVALIDE",
        detail: "Le seuil limite ne doit pas atteindre la valeur de la condition.",
      });
    }
  }
  const credits = conditions[0];
  const seuil = seuils.find((s) => s.conditionId === credits?.id);
  const valeur = seuil?.valeur ?? credits?.valeur ?? 0;
  const limite = seuil ? seuil.seuilLimite : (credits?.seuilLimite ?? null);
  const avant: SimulationDeliberation["avant"] = {};
  const apres: SimulationDeliberation["apres"] = {};
  const changements: SimulationDeliberation["changements"] = [];
  for (const s of situationsFictives(deliberationId)) {
    const actuel = s.etatPropose;
    const simule: EtatDecision = !REEVALUES.includes(actuel)
      ? actuel
      : s.creditsAnnuels >= valeur
        ? actuel === "ADMIS_APRES_RATTRAPAGE"
          ? actuel
          : "ADMIS"
        : limite !== null && s.creditsAnnuels >= limite
          ? "A_DELIBERER"
          : "AJOURNE";
    avant[actuel] = (avant[actuel] ?? 0) + 1;
    apres[simule] = (apres[simule] ?? 0) + 1;
    if (simule !== actuel) {
      changements.push({
        situationId: s.id,
        inscriptionAnnuelleId: s.inscriptionAnnuelleId,
        matricule: s.matricule,
        nom: s.nom,
        prenom: s.prenom,
        avant: actuel,
        apres: simule,
        decisionJury: s.etatDecide,
      });
    }
  }
  changements.sort((a, b) => a.nom.localeCompare(b.nom) || a.prenom.localeCompare(b.prenom));
  return {
    deliberationId,
    regles: d.regles.map((r) => ({
      code: r.code,
      version: r.version,
      combinaison: "ET",
      conditions: (r.conditions ?? []).map((c) => ({
        id: c.id,
        variable: c.variable,
        cible: c.ue?.code ?? c.niveau?.code ?? null,
        operateur: ">=",
        valeur: c.valeur,
        seuilLimite: c.seuilLimite,
        derogeable: c.derogeable,
      })),
    })),
    avant,
    apres,
    changements,
  };
}
