import type { ActionVue, DetailEntreeAudit, EntreeAudit, PageEntrees } from "@/modules/audit/types";

/**
 * Entrées fictives du journal d'audit pour les tests (AGENT.md, section 8.2).
 *   fabriquerEntree({ action: "REFUS_ACCES", categorieAction: "SECURITE" })
 */
export function fabriquerEntree(surcharge: Partial<EntreeAudit> = {}): EntreeAudit {
  return {
    id: 88001,
    dateAction: "2026-07-10T09:30:00Z",
    utilisateurId: 1201,
    auteur: "Awa Exemple",
    adresseIp: "10.0.0.4",
    action: "DECISION_JURY",
    libelleAction: "Décision du jury",
    categorieAction: "DELIBERATION",
    entite: "SituationAcademique",
    entiteId: 5501,
    deliberationId: 3401,
    resume: "EF24-0157 · EXEMPLE Paul : Sous condition → Admis",
    motif: "Assiduité et progression en Génie logiciel",
    ...surcharge,
  };
}

export function fabriquerPage(entrees: EntreeAudit[], total = entrees.length): PageEntrees {
  return {
    content: entrees,
    totalElements: total,
    totalPages: Math.max(1, Math.ceil(total / 50)),
    number: 0,
    size: 50,
  };
}

export function fabriquerDetail(surcharge: Partial<DetailEntreeAudit> = {}): DetailEntreeAudit {
  const entree = fabriquerEntree();
  return {
    entree,
    ancienneValeur: { decision: "SOUS_CONDITION", ueExigees: ["ISI3101"] },
    nouvelleValeur: { decision: "ADMIS" },
    historique: [entree, fabriquerEntree({ id: 87001, dateAction: "2026-07-09T15:00:00Z" })],
    ...surcharge,
  };
}

export const ACTIONS_FICTIVES: ActionVue[] = [
  { code: "DECISION_JURY", libelle: "Décision du jury", categorie: "DELIBERATION" },
  { code: "REFUS_ACCES", libelle: "Refus d'accès", categorie: "SECURITE" },
  { code: "NOTE_REMPLACEE", libelle: "Note remplacée", categorie: "NOTE" },
  { code: "REFERENTIEL_CLASSE_CREATION", libelle: "Classe créée", categorie: "AUTRE" },
];
