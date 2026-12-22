import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import {
  CREDITS,
  EXPLICATIONS,
  introuvable,
  maintenant,
  nonModifiable,
  stock,
  trouver,
} from "./fictif";
import type {
  DecisionVue,
  DonneesDecision,
  DossierVue,
  ECVue,
  EtatDecision,
  SituationVue,
  UEVue,
} from "./types";

/**
 * Dossiers de l'API fictive de M7 (lot 2) : maquette de 6 UE de 10 crédits (EC de 4, 3 et 3),
 * décisions, décision en lot, relèvement et recalcul. Mêmes erreurs que l'API.
 */

const UES = ["Mathématiques", "Algorithmique", "Programmation", "Systèmes", "Réseaux", "Langues"];
const CREDITS_EC = [4, 3, 3];
const CHOISIS: EtatDecision[] = ["ADMIS", "AJOURNE", "SOUS_CONDITION"];

function erreur(status: number, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

/** Situation en vigueur ou ancienne version. */
function situationFictive(id: number): {
  s: SituationVue;
  enVigueur: boolean;
  deliberationId: number;
} {
  for (const [deliberationId, liste] of stock().situations) {
    const s = liste.find((x) => x.id === id);
    if (s) return { s, enVigueur: true, deliberationId };
  }
  const ancienne = stock().anciennes.get(id);
  if (!ancienne) introuvable();
  return { s: ancienne, enVigueur: false, deliberationId: Math.floor(id / 100_000) };
}

/**
 * EC validés de la première version : des UE entières, puis des EC d'autres UE, pour atteindre
 * exactement les crédits voulus (4/3/3 par UE).
 */
function validesInitiaux(credits: number): Set<number> {
  for (let pleines = Math.min(UES.length, Math.floor(credits / 10)); pleines >= 0; pleines--) {
    const reste = credits - pleines * 10;
    const candidats = Array.from(
      { length: (UES.length - pleines) * CREDITS_EC.length },
      (_, i) => pleines * CREDITS_EC.length + i,
    );
    const choisis = sousEnsemble(candidats, reste);
    if (choisis) {
      return new Set([
        ...Array.from({ length: pleines * CREDITS_EC.length }, (_, i) => i),
        ...choisis,
      ]);
    }
  }
  return new Set();
}

function sousEnsemble(candidats: number[], somme: number): number[] | undefined {
  if (somme === 0) return [];
  const [premier, ...autres] = candidats;
  if (premier === undefined || somme < 0) return undefined;
  const avec = sousEnsemble(autres, somme - CREDITS_EC[premier % CREDITS_EC.length]!);
  return avec ? [premier, ...avec] : sousEnsemble(autres, somme);
}

/** Résultats d'EC de l'inscription : les premiers EC validés jusqu'aux crédits de la version. */
export function ues(s: SituationVue): UEVue[] {
  // Crédits de la première version : les relèvements s'y ajoutent.
  const base = CREDITS[(s.inscriptionAnnuelleId % 100) - 1] ?? s.creditsAnnuels;
  const validesAuDepart = validesInitiaux(base);
  return UES.map((libelle, u) => {
    const ecs: ECVue[] = CREDITS_EC.map((credits, e) => {
      const k = u * CREDITS_EC.length + e;
      const resultatEcId = s.inscriptionAnnuelleId * 100 + k;
      const r = stock().notesRelevees.get(resultatEcId);
      const releve = r && s.version >= r.version ? r.note : null;
      const valideAuDepart = validesAuDepart.has(k);
      const noteEC = valideAuDepart ? 10 + ((k * 7) % 8) / 2 : 7.5 + (k % 4) / 2;
      const retenue = releve ?? noteEC;
      const valide = retenue >= 10;

      return {
        resultatEcId,
        code: `EC${u + 1}${e + 1}`,
        libelle: `${libelle} ${e + 1}`,
        credits,
        noteEC,
        noteRelevee: releve,
        noteRetenue: retenue,
        valide,
        eliminatoire: false,
        incomplet: false,
        creditsAcquis: valide ? credits : 0,
      };
    });
    const valide = ecs.every((x) => x.valide);
    const moyenne =
      Math.round((ecs.reduce((t, x) => t + (x.noteRetenue ?? 0) * x.credits, 0) / 10) * 100) / 100;
    return {
      maquetteUeId: 500 + u,
      code: `UE${u + 1}`,
      libelle,
      credits: 10,
      moyenne,
      complete: true,
      valide,
      creditsAcquis: valide ? 10 : ecs.reduce((t, x) => t + x.creditsAcquis, 0),
      ecs,
    };
  });
}

function versions(s: SituationVue, enVigueurId: number) {
  const toutes = [
    ...[...stock().anciennes.values()].filter(
      (x) => x.inscriptionAnnuelleId === s.inscriptionAnnuelleId,
    ),
    ...[...stock().situations.values()]
      .flat()
      .filter((x) => x.inscriptionAnnuelleId === s.inscriptionAnnuelleId),
  ].sort((a, b) => a.version - b.version);
  return toutes.map((x) => ({
    situationId: x.id,
    numero: x.version,
    enVigueur: x.id === enVigueurId,
    dateCalcul: stock().datesCalcul.get(x.id) ?? "2026-12-18T17:05:00",
    etatPropose: x.etatPropose,
    creditsAnnuels: x.creditsAnnuels,
  }));
}

export function dossierFictif(situationId: number): DossierVue {
  const { s, enVigueur, deliberationId } = situationFictive(situationId);
  trouver(deliberationId);
  const liste = ues(s);
  const nonValides = liste.flatMap((u) => u.ecs.filter((e) => !e.valide));
  const enVigueurId =
    stock()
      .situations.get(deliberationId)
      ?.find((x) => x.inscriptionAnnuelleId === s.inscriptionAnnuelleId)?.id ?? s.id;
  return structuredClone({
    deliberationId,
    situation: s,
    enVigueur,
    dateCalcul: stock().datesCalcul.get(s.id) ?? "2026-12-18T17:05:00",
    ues: liste,
    dettes:
      s.etatPropose === "BLOQUE_POUR_DETTE"
        ? [{ ec: "EC-PREC-12", credits: 6, niveauOrigine: "ING1", anneeOrigine: "2025-2026" }]
        : [],
    options:
      s.etatPropose === "A_DELIBERER"
        ? nonValides
            .map((e) => ({
              resultatEcId: e.resultatEcId,
              ec: e.code,
              noteActuelle: e.noteRetenue ?? 0,
              noteCible: 10,
              pointsAjoutes: Math.round((10 - (e.noteRetenue ?? 0)) * 100) / 100,
              creditsObtenus: e.credits,
            }))
            .sort(
              (a, b) => a.pointsAjoutes - b.pointsAjoutes || b.creditsObtenus - a.creditsObtenus,
            )
            .slice(0, 4)
            .map((o, i) => ({ ...o, rang: i + 1 }))
        : [],
    uesPrioritaires: liste
      .filter((u) => !u.valide)
      .map((u) => ({
        maquetteUeId: u.maquetteUeId,
        ue: `${u.code} ${u.libelle}`,
        creditsApportes: u.credits - u.creditsAcquis,
        ecart: Math.round((10 - (u.moyenne ?? 0)) * 100) / 100,
      }))
      .sort((a, b) => a.ecart - b.ecart)
      .map((u, i) => ({ ...u, rang: i + 1 })),
    decision: stock().decisions.get(s.propositionId) ?? null,
    relevements: stock().relevements.get(s.inscriptionAnnuelleId) ?? [],
    versions: versions(s, enVigueurId),
  });
}

/** Situation en vigueur, délibération ouverte au jury, verrou à jour. */
function exigerModifiable(situationId: number, verrou: number) {
  const { s, enVigueur, deliberationId } = situationFictive(situationId);
  const d = trouver(deliberationId);
  if (d.statut === "CLOTUREE") nonModifiable("La délibération est clôturée.");
  if (d.statut !== "EN_SEANCE" && d.statut !== "ROUVERTE") {
    erreur(422, "TRANSITION_INTERDITE", "La séance n'est pas ouverte.");
  }
  if (!enVigueur || s.verrou !== verrou) {
    erreur(409, "MODIFICATION_CONCURRENTE", "Le dossier a été modifié entre-temps.");
  }
  return { s, d };
}

function exigerMotif(motif: string, sujet: string) {
  if (!motif.trim()) erreur(422, "MOTIF_OBLIGATOIRE", `Le motif ${sujet} est obligatoire.`);
}

export function statuerFictif(propositionId: number, donnees: DonneesDecision): DossierVue {
  const s = [...stock().situations.values()].flat().find((x) => x.propositionId === propositionId);
  if (!s) introuvable();
  exigerModifiable(s.id, donnees.verrou);
  exigerMotif(donnees.motif, "de la décision");
  if (
    donnees.etat === "A_DELIBERER" ||
    (!CHOISIS.includes(donnees.etat) && donnees.etat !== s.etatPropose)
  ) {
    erreur(422, "DECISION_INVALIDE", "Le jury décide ADMIS, AJOURNE ou SOUS_CONDITION.");
  }
  const nonValidees = ues(s).filter((u) => !u.valide);
  const sousCondition = donnees.etat === "SOUS_CONDITION";
  if (
    sousCondition === (donnees.maquetteUeIds.length === 0) ||
    !donnees.maquetteUeIds.every((id) => nonValidees.some((u) => u.maquetteUeId === id))
  ) {
    erreur(
      422,
      "UE_EXIGEES_INCOHERENTES",
      "SOUS_CONDITION exige au moins une UE non validée ; les autres décisions n'en exigent aucune.",
    );
  }
  const decision: DecisionVue = {
    id: propositionId,
    etat: donnees.etat,
    motif: donnees.motif.trim(),
    auteurId: 0,
    auteur: "Session Exemple",
    dateDecision: maintenant(),
    uesExigees: nonValidees
      .filter((u) => donnees.maquetteUeIds.includes(u.maquetteUeId))
      .map((u) => `${u.code} ${u.libelle}`),
    change: donnees.etat !== s.etatPropose,
  };
  stock().decisions.set(propositionId, decision);
  Object.assign(s, { etatDecide: donnees.etat, etatRetenu: donnees.etat, verrou: s.verrou + 1 });
  return dossierFictif(s.id);
}

export function confirmerEnLotFictif(
  deliberationId: number,
  propositionIds: number[],
  motif: string,
): number {
  const d = trouver(deliberationId);
  if (d.statut !== "EN_SEANCE" && d.statut !== "ROUVERTE") {
    erreur(422, "TRANSITION_INTERDITE", "La séance n'est pas ouverte.");
  }
  exigerMotif(motif, "commun");
  const situations = stock().situations.get(deliberationId) ?? [];
  const choisies = propositionIds.map((id) => situations.find((s) => s.propositionId === id));
  const refusees = propositionIds.filter(
    (id, i) =>
      !choisies[i] || choisies[i].etatPropose === "A_DELIBERER" || stock().decisions.has(id),
  );
  if (refusees.length > 0) {
    erreur(422, "DECISION_INVALIDE", `Propositions refusées : ${refusees.join(", ")}.`);
  }
  for (const s of choisies as SituationVue[]) {
    stock().decisions.set(s.propositionId, {
      id: s.propositionId,
      etat: s.etatPropose,
      motif: motif.trim(),
      auteurId: 0,
      auteur: "Session Exemple",
      dateDecision: maintenant(),
      uesExigees: [],
      change: false,
    });
    Object.assign(s, {
      etatDecide: s.etatPropose,
      etatRetenu: s.etatPropose,
      verrou: s.verrou + 1,
    });
  }
  return choisies.length;
}

/** Nouvelle version de la situation, avec les notes relevées. */
function nouvelleVersion(s: SituationVue, deliberationId: number): SituationVue {
  const credits = ues({ ...s, version: s.version + 1 }).reduce((t, u) => t + u.creditsAcquis, 0);
  const etat: EtatDecision =
    s.etatPropose === "BLOQUE_POUR_DETTE"
      ? "BLOQUE_POUR_DETTE"
      : credits >= 45
        ? "ADMIS"
        : credits >= 42
          ? "A_DELIBERER"
          : "AJOURNE";
  const liste = stock().situations.get(deliberationId)!;
  const ids = [...liste.map((x) => x.id), ...stock().anciennes.keys()];
  const id = Math.max(...ids) + 1;
  const suivante: SituationVue = {
    ...s,
    id,
    propositionId: id,
    version: s.version + 1,
    creditsAnnuels: credits,
    creditsCumules: credits,
    etatPropose: etat,
    explication: EXPLICATIONS[etat],
    etatDecide: null,
    etatRetenu: etat,
    verrou: 0,
  };
  stock().anciennes.set(s.id, s);
  liste.splice(liste.indexOf(s), 1, suivante);
  stock().datesCalcul.set(id, maintenant());
  return suivante;
}

export function releverFictif(
  resultatEcId: number,
  donnees: { nouvelleNote: number; motif: string; verrou: number },
): DossierVue {
  const inscription = Math.floor(resultatEcId / 100);
  const entree = [...stock().situations.entries()]
    .map(([deliberationId, l]) => ({
      deliberationId,
      s: l.find((x) => x.inscriptionAnnuelleId === inscription),
    }))
    .find((x) => x.s);
  if (!entree?.s) introuvable();
  const { s } = exigerModifiable(entree.s.id, donnees.verrou);
  exigerMotif(donnees.motif, "du relèvement");
  const ec = ues(s)
    .flatMap((u) => u.ecs)
    .find((e) => e.resultatEcId === resultatEcId);
  if (!ec) introuvable();
  if (ec.valide || donnees.nouvelleNote <= (ec.noteRetenue ?? 0) || donnees.nouvelleNote > 20) {
    erreur(
      422,
      "RELEVEMENT_INVALIDE",
      "Seule la note d'un EC non validé se relève, vers une note plus haute et au plus 20.",
    );
  }
  stock().notesRelevees.set(resultatEcId, { note: donnees.nouvelleNote, version: s.version + 1 });
  const historique = stock().relevements.get(inscription) ?? [];
  historique.push({
    ec: ec.code,
    ancienneValeur: ec.noteRetenue ?? 0,
    nouvelleValeur: donnees.nouvelleNote,
    motif: donnees.motif.trim(),
    auteur: "Session Exemple",
    dateRelevement: maintenant(),
  });
  stock().relevements.set(inscription, historique);
  return dossierFictif(nouvelleVersion(s, entree.deliberationId).id);
}

export function recalculerFictif(
  situationId: number,
  donnees: { motif: string; verrou: number },
): DossierVue {
  const { s, d } = exigerModifiable(situationId, donnees.verrou);
  if (d.statut !== "ROUVERTE") {
    erreur(422, "TRANSITION_INTERDITE", "Un dossier ne se recalcule que pendant une réouverture.");
  }
  exigerMotif(donnees.motif, "du recalcul");
  return dossierFictif(nouvelleVersion(s, d.id).id);
}
