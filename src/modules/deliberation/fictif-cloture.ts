import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import { resumesFictifs } from "@/modules/securite/utilisateurs/fictif";

import { maintenant, nonModifiable, stock, trouver } from "./fictif";
import type {
  CompteDesignable,
  DeliberationVue,
  EtudiantSignaleSynthese,
  RapportCloture,
  SyntheseDeliberation,
} from "./types";

/**
 * Jury, synthèse, validation et publication de l'API fictive de M7 (lot 3). Mêmes règles et
 * mêmes erreurs que l'API (CU08, CU17).
 */

function erreur(status: number, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

/** Comme GET /deliberations/{id}/comptes-designables : comptes actifs, par nom puis prénom. */
export function comptesDesignablesFictifs(): CompteDesignable[] {
  return resumesFictifs()
    .filter((c) => c.statut === "ACTIF")
    .sort((a, b) => a.nom.localeCompare(b.nom) || a.prenom.localeCompare(b.prenom))
    .map((c) => ({ id: c.id, nomComplet: `${c.prenom} ${c.nom}`, email: c.email }));
}

export function constituerJuryFictif(
  deliberationId: number,
  presidentId: number,
  membreIds: number[],
): DeliberationVue {
  const d = trouver(deliberationId);
  if (d.statut === "CLOTUREE") nonModifiable("Le jury d'une délibération clôturée est figé.");
  if (!presidentId && presidentId !== 0) {
    erreur(422, "JURY_INVALIDE", "Le jury doit avoir un président.");
  }
  if (membreIds.length === 0)
    erreur(422, "JURY_INVALIDE", "Le jury doit avoir au moins un membre.");
  const ids = [presidentId, ...membreIds];
  if (new Set(ids).size !== ids.length) {
    erreur(422, "JURY_INVALIDE", "Une personne ne figure qu'une fois dans le jury.");
  }
  const comptes = comptesDesignablesFictifs();
  if (!ids.every((id) => comptes.some((c) => c.id === id))) {
    erreur(422, "JURY_INVALIDE", "Seuls les comptes actifs de l'école peuvent siéger au jury.");
  }
  // Date sans heure (LocalDate dans l'API).
  const date = maintenant().slice(0, 10);
  d.jury = ids.map((utilisateurId, i) => {
    const qualite = i === 0 ? ("PRESIDENT" as const) : ("MEMBRE" as const);
    const avant = d.jury.find((m) => m.utilisateurId === utilisateurId);
    const c = comptes.find((x) => x.id === utilisateurId)!;
    return {
      utilisateurId,
      nomComplet: c.nomComplet,
      qualite,
      dateDesignation: avant && avant.qualite === qualite ? avant.dateDesignation : date,
      compteActif: true,
    };
  });
  d.verrou += 1;
  return structuredClone(d);
}

export function syntheseFictive(deliberationId: number): SyntheseDeliberation {
  const d = trouver(deliberationId);
  const situations = stock().situations.get(deliberationId) ?? [];
  const signale = (s: (typeof situations)[number]): EtudiantSignaleSynthese => ({
    inscriptionAnnuelleId: s.inscriptionAnnuelleId,
    situationId: s.id,
    matricule: s.matricule,
    nom: s.nom,
    prenom: s.prenom,
  });
  const parResultat: SyntheseDeliberation["parResultat"] = {};
  for (const s of situations) parResultat[s.etatRetenu] = (parResultat[s.etatRetenu] ?? 0) + 1;
  const enAttente = situations
    .filter((s) => s.etatPropose === "A_DELIBERER" && !s.etatDecide)
    .map(signale);
  return {
    deliberationId,
    statut: d.statut,
    inscrits: situations.length,
    situations: situations.length,
    parResultat,
    decisionsJury: situations.filter((s) => s.etatDecide).length,
    relevements: situations.reduce(
      (t, s) => t + (stock().relevements.get(s.inscriptionAnnuelleId)?.length ?? 0),
      0,
    ),
    enAttente,
    sansSituation: [],
    validable: enAttente.length === 0,
  };
}

export function validerFictif(deliberationId: number): RapportCloture {
  const d = trouver(deliberationId);
  if (d.statut === "CLOTUREE") nonModifiable("La délibération est déjà clôturée.");
  if (d.statut !== "EN_SEANCE" && d.statut !== "ROUVERTE") {
    erreur(422, "TRANSITION_INTERDITE", "La séance n'est pas ouverte.");
  }
  const synthese = syntheseFictive(deliberationId);
  if (!synthese.validable) {
    erreur(
      422,
      "DOSSIERS_EN_ATTENTE",
      `Validation impossible : ${synthese.enAttente.length} dossier(s) à délibérer sans décision.`,
    );
  }
  d.statut = "CLOTUREE";
  d.dateCloture = maintenant();
  // Une nouvelle clôture (après réouverture) demande une nouvelle publication.
  d.datePublication = null;
  d.verrou += 1;
  return {
    deliberationId,
    dateCloture: d.dateCloture,
    synthese: { ...synthese, statut: "CLOTUREE" },
    // Approximation fictive : un acquis par tranche de 10 crédits validés.
    acquisEnregistres: (stock().situations.get(deliberationId) ?? []).reduce(
      (t, s) => t + Math.floor(s.creditsAnnuels / 10),
      0,
    ),
    acquisExistants: 0,
    acquisRetires: 0,
  };
}

export function publierFictif(deliberationId: number): { datePublication: string } {
  const d = trouver(deliberationId);
  if (d.statut !== "CLOTUREE" || d.datePublication) {
    erreur(
      422,
      "TRANSITION_INTERDITE",
      "Seule une délibération clôturée et non publiée se publie.",
    );
  }
  d.datePublication = maintenant().slice(0, 10);
  d.verrou += 1;
  return { datePublication: d.datePublication };
}
