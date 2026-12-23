import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import { DELAI_RECLAMATION_JOURS, introuvable, maintenant, stock, trouver } from "./fictif";
import { dossierFictif } from "./fictif-dossier";
import type { ECContestable, ReclamationVue } from "./types";

/**
 * Réclamations et réouverture de l'API fictive de M7 (lot 4, CU14). Mêmes règles et mêmes
 * erreurs que l'API (décision 0023) ; délai de réclamation fictif : 7 jours.
 */

const DELAI_JOURS = DELAI_RECLAMATION_JOURS;
const AUTEUR = "Session Exemple";

function erreur(status: number, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

function invalide(detail: string): never {
  erreur(422, "RECLAMATION_INVALIDE", detail);
}

function exigerMotif(texte: string | undefined, sujet: string) {
  if (!texte?.trim()) erreur(422, "MOTIF_OBLIGATOIRE", `${sujet} est obligatoire.`);
}

function reclamation(id: number): ReclamationVue {
  return stock().reclamations.find((r) => r.id === id) ?? introuvable();
}

export function reclamationsFictives(deliberationId: number): ReclamationVue[] {
  trouver(deliberationId);
  return structuredClone(stock().reclamations.filter((r) => r.deliberationId === deliberationId));
}

/** EC de la situation en vigueur de l'étudiant. */
export function ecsContestablesFictifs(situationId: number): ECContestable[] {
  return dossierFictif(situationId).ues.flatMap((u) =>
    u.ecs.map((e) => ({ resultatEcId: e.resultatEcId, code: e.code, libelle: e.libelle })),
  );
}

export function enregistrerReclamationFictive(
  deliberationId: number,
  donnees: { inscriptionAnnuelleId: number; resultatEcId?: number; objet: string; motif: string },
): ReclamationVue {
  const d = trouver(deliberationId);
  if (!donnees.objet.trim() || !donnees.motif.trim()) {
    invalide("L'objet et le motif de la réclamation sont obligatoires.");
  }
  if (!d.datePublication) invalide("Les réclamations se déposent après la publication.");
  const s = (stock().situations.get(deliberationId) ?? []).find(
    (x) => x.inscriptionAnnuelleId === donnees.inscriptionAnnuelleId,
  );
  if (!s) invalide("Cet étudiant n'a pas de situation dans cette délibération.");
  const ec = donnees.resultatEcId
    ? ecsContestablesFictifs(s.id).find((e) => e.resultatEcId === donnees.resultatEcId)
    : undefined;
  if (donnees.resultatEcId && !ec) invalide("Cet EC n'est pas dans la situation de l'étudiant.");
  const aujourdhui = maintenant().slice(0, 10);
  const limite = new Date(`${d.datePublication}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + DELAI_JOURS);
  const horsDelai = aujourdhui > limite.toISOString().slice(0, 10);
  const id = Math.max(0, ...stock().reclamations.map((r) => r.id)) + 1;
  const r: ReclamationVue = {
    id,
    numero: `REC-2026-${String(id).padStart(3, "0")}`,
    deliberationId,
    inscriptionAnnuelleId: s.inscriptionAnnuelleId,
    matricule: s.matricule,
    nom: s.nom,
    prenom: s.prenom,
    resultatEcId: ec?.resultatEcId ?? null,
    ec: ec?.code ?? null,
    objet: donnees.objet.trim(),
    motif: donnees.motif.trim(),
    dateDepot: aujourdhui,
    statut: horsDelai ? "HORS_DELAI" : "RECUE",
    issue: horsDelai
      ? `Déposée le ${aujourdhui}, après le délai de ${DELAI_JOURS} jour(s) suivant la publication.`
      : null,
    dateCloture: horsDelai ? maintenant() : null,
    enregistreePar: AUTEUR,
    motifDemande: null,
    dateDemande: null,
    demandeePar: null,
    motifReouverture: null,
    dateReouverture: null,
    autoriseePar: null,
    verrou: 0,
  };
  stock().reclamations.unshift(r);
  return structuredClone(r);
}

export function demanderReouvertureFictive(reclamationId: number, motif: string): ReclamationVue {
  const r = reclamation(reclamationId);
  exigerMotif(motif, "Le motif de la demande");
  if (r.statut !== "RECUE") invalide("La réouverture se demande sur une réclamation reçue.");
  if (trouver(r.deliberationId).statut !== "CLOTUREE") {
    erreur(422, "TRANSITION_INTERDITE", "La délibération n'est pas clôturée.");
  }
  Object.assign(r, {
    statut: "EN_INSTRUCTION",
    motifDemande: motif.trim(),
    dateDemande: maintenant(),
    demandeePar: AUTEUR,
    verrou: r.verrou + 1,
  });
  return structuredClone(r);
}

export function autoriserReouvertureFictive(
  deliberationId: number,
  reclamationId: number,
  motif: string,
): ReclamationVue {
  const d = trouver(deliberationId);
  const r = reclamation(reclamationId);
  exigerMotif(motif, "Le motif de la réouverture");
  if (r.deliberationId !== deliberationId || r.statut !== "EN_INSTRUCTION" || r.dateReouverture) {
    invalide("Aucune demande de réouverture en attente sur cette réclamation.");
  }
  if (d.statut !== "CLOTUREE" || !d.datePublication) {
    erreur(422, "TRANSITION_INTERDITE", "La délibération n'est pas clôturée et publiée.");
  }
  const date = maintenant();
  d.statut = "ROUVERTE";
  d.verrou += 1;
  stock().datesReouverture.set(deliberationId, date);
  Object.assign(r, {
    motifReouverture: motif.trim(),
    dateReouverture: date,
    autoriseePar: AUTEUR,
    verrou: r.verrou + 1,
  });
  return structuredClone(r);
}

export function cloturerReclamationFictive(
  reclamationId: number,
  statut: "ACCEPTEE" | "REJETEE",
  issue: string,
): ReclamationVue {
  const r = reclamation(reclamationId);
  exigerMotif(issue, "L'issue de la réclamation");
  if (["ACCEPTEE", "REJETEE", "HORS_DELAI"].includes(r.statut)) {
    invalide(`La réclamation ${r.numero} est déjà close.`);
  }
  if (statut === "ACCEPTEE") {
    const d = trouver(r.deliberationId);
    const reouverture = stock().datesReouverture.get(r.deliberationId);
    const corrigee =
      d.statut === "CLOTUREE" &&
      !!reouverture &&
      reouverture.slice(0, 10) >= r.dateDepot &&
      !!d.dateCloture &&
      // À la seconde près ici (l'API compare des instants plus fins) : « >= ».
      d.dateCloture >= reouverture;
    if (!corrigee) {
      invalide(
        "Acceptée seulement après une réouverture postérieure au dépôt, suivie d'une nouvelle clôture.",
      );
    }
  }
  Object.assign(r, {
    statut,
    issue: issue.trim(),
    dateCloture: maintenant(),
    verrou: r.verrou + 1,
  });
  return structuredClone(r);
}
