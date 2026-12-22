import "server-only";

import { deliberationsFictives, situationsFictives, stock } from "@/modules/deliberation/fictif";
import { ues } from "@/modules/deliberation/fictif-dossier";
import {
  ETATS_DECISION,
  type DeliberationVue,
  type SituationVue,
} from "@/modules/deliberation/types";
import { filieresFictives } from "@/modules/referentiel/fictif";

import { xlsxFictif } from "./formats-fictifs";
import { taux } from "./statistiques";
import type {
  FiltresStatistiques,
  LigneStatistiques,
  Statistiques,
  StatistiquesJury,
  StatistiquesRattrapage,
} from "./types";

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

/** Délibérations figées du filtre et leurs situations, filtrées par filière (comme l'API). */
function retenuesDuFiltre(
  filtres: FiltresStatistiques,
): { d: DeliberationVue; situations: SituationVue[] }[] {
  const codeFiliere = filtres.filiereId
    ? (filieresFictives().find((f) => f.id === filtres.filiereId)?.code ?? "")
    : null;
  return deliberationsFictives({ anneeId: filtres.anneeId, niveauId: filtres.niveauId })
    .filter((d) => d.statut !== "EN_PREPARATION")
    .sort((a, b) => a.anneeCode.localeCompare(b.anneeCode) || a.niveauId - b.niveauId)
    .map((d) => ({
      d,
      situations: situationsFictives(d.id).filter(
        (s) => codeFiliere === null || s.filiere === codeFiliere,
      ),
    }));
}

export function statistiquesFictives(filtres: FiltresStatistiques): Statistiques {
  const parNiveau: LigneStatistiques[] = [];
  const parFiliere: LigneStatistiques[] = [];
  const toutes: SituationVue[] = [];
  let provisoire = false;
  for (const { d, situations: retenues } of retenuesDuFiltre(filtres)) {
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

// --- Onglets « UE et rattrapage » et « Décisions du jury » (décision 0031 de l'API) ---

/** Seuil et seuil limite des délibérations fictives (règle ING-N1-N2). */
const SEUIL = 45;
const SEUIL_LIMITE = 42;

const moyenne = (somme: number, n: number) => (n === 0 ? null : Math.round((somme * 10) / n) / 10);

/**
 * Rattrapage fictif, déterministe : les admis après rattrapage et une inscription sur quatre
 * sont passés au rattrapage, dans leur première UE non validée (sinon la dernière). Une UE
 * validée au rattrapage ne l'était pas en session normale : 3 crédits de moins avant.
 */
function rattrapage(s: SituationVue) {
  const liste = ues(s);
  const present = s.etatRetenu === "ADMIS_APRES_RATTRAPAGE" || s.inscriptionAnnuelleId % 4 === 0;
  const indice = present
    ? (() => {
        const i = liste.findIndex((u) => !u.valide);
        return i < 0 ? liste.length - 1 : i;
      })()
    : -1;
  const gagne = indice >= 0 && liste[indice]!.valide ? 3 : 0;
  return {
    present,
    avant: s.creditsAnnuels - gagne,
    ues: liste.map((u, i) => ({
      ...u,
      presentee: i === indice,
      valideeSessionNormale: i === indice ? false : u.valide,
    })),
  };
}

export function statistiquesRattrapageFictives(
  filtres: FiltresStatistiques,
): StatistiquesRattrapage {
  const resultat: StatistiquesRattrapage = {
    provisoire: false,
    deliberes: 0,
    etudiantsAuRattrapage: 0,
    uesPresentees: 0,
    uesValidees: 0,
    admisGraceAuRattrapage: 0,
    creditsGagnesMoyenne: null,
    issue: {},
    parNiveau: [],
    ues: [],
    situationsNonRenseignees: 0,
  };
  let gagnes = 0;
  const parUe = new Map<
    string,
    StatistiquesRattrapage["ues"][number] & { sn: number; final: number }
  >();
  for (const { d, situations } of retenuesDuFiltre(filtres)) {
    const enCours = d.statut !== "CLOTUREE";
    resultat.provisoire ||= enCours;
    let etudiants = 0;
    let avant = 0;
    let apres = 0;
    for (const s of situations) {
      if (s.etatRetenu !== "A_DELIBERER") resultat.deliberes++;
      if (s.etatRetenu === "ADMIS_APRES_RATTRAPAGE") resultat.admisGraceAuRattrapage++;
      const r = rattrapage(s);
      for (const u of r.ues) {
        const cle = `${d.niveauCode}-${u.code}`;
        const c = parUe.get(cle) ?? {
          code: u.code,
          libelle: u.libelle,
          niveau: d.niveauCode,
          credits: u.credits,
          inscrits: 0,
          presentesAuRattrapage: 0,
          tauxSessionNormale: null,
          tauxFinal: null,
          sn: 0,
          final: 0,
        };
        c.inscrits++;
        if (u.presentee) c.presentesAuRattrapage++;
        if (u.valideeSessionNormale) c.sn++;
        if (u.valide) c.final++;
        parUe.set(cle, c);
      }
      if (!r.present) continue;
      etudiants++;
      avant += r.avant;
      apres += s.creditsAnnuels;
      resultat.issue[s.etatRetenu] = (resultat.issue[s.etatRetenu] ?? 0) + 1;
      for (const u of r.ues.filter((x) => x.presentee)) {
        resultat.uesPresentees++;
        if (u.valide) resultat.uesValidees++;
      }
    }
    resultat.etudiantsAuRattrapage += etudiants;
    gagnes += apres - avant;
    resultat.parNiveau.push({
      deliberationId: d.id,
      annee: d.anneeCode,
      niveau: d.niveauCode,
      provisoire: enCours,
      etudiantsAuRattrapage: etudiants,
      creditsAvant: moyenne(avant, etudiants),
      creditsApres: moyenne(apres, etudiants),
      seuil: SEUIL,
    });
  }
  resultat.creditsGagnesMoyenne = moyenne(gagnes, resultat.etudiantsAuRattrapage);
  resultat.ues = [...parUe.values()]
    .map(({ sn, final, ...u }) => ({
      ...u,
      tauxSessionNormale: taux(sn, u.inscrits),
      tauxFinal: taux(final, u.inscrits),
    }))
    .sort(
      (a, b) =>
        (a.tauxSessionNormale ?? 101) - (b.tauxSessionNormale ?? 101) ||
        a.code.localeCompare(b.code),
    );
  return resultat;
}

export function statistiquesJuryFictives(filtres: FiltresStatistiques): StatistiquesJury {
  const resultat: StatistiquesJury = {
    provisoire: false,
    deliberes: 0,
    casADeliberer: 0,
    propositionsDefinitives: 0,
    propositionsConfirmees: 0,
    propositionsModifiees: 0,
    modifieesAvecRelevement: 0,
    relevements: 0,
    etudiantsReleves: 0,
    casParNiveau: [],
    deliberations: [],
  };
  for (const { d, situations } of retenuesDuFiltre(filtres)) {
    const enCours = d.statut !== "CLOTUREE";
    resultat.provisoire ||= enCours;
    const repartition: StatistiquesJury["casParNiveau"][number]["repartition"] = {};
    let cas = 0;
    let admis = 0;
    for (const s of situations) {
      const releves = stock().relevements.get(s.inscriptionAnnuelleId)?.length ?? 0;
      if (s.etatRetenu !== "A_DELIBERER") resultat.deliberes++;
      resultat.relevements += releves;
      if (releves > 0) resultat.etudiantsReleves++;
      if (s.etatPropose === "A_DELIBERER") {
        cas++;
        repartition[s.etatRetenu] = (repartition[s.etatRetenu] ?? 0) + 1;
        if (s.etatRetenu === "ADMIS") admis++;
        continue;
      }
      resultat.propositionsDefinitives++;
      if (s.etatRetenu !== s.etatPropose) {
        resultat.propositionsModifiees++;
        if (releves > 0) resultat.modifieesAvecRelevement++;
      } else {
        resultat.propositionsConfirmees++;
      }
    }
    resultat.casADeliberer += cas;
    resultat.casParNiveau.push({
      deliberationId: d.id,
      annee: d.anneeCode,
      niveau: d.niveauCode,
      provisoire: enCours,
      repartition,
    });
    resultat.deliberations.push({
      deliberationId: d.id,
      annee: d.anneeCode,
      niveau: d.niveauCode,
      provisoire: enCours,
      president: d.jury.find((m) => m.qualite === "PRESIDENT")?.nomComplet ?? null,
      seuils: [{ seuil: SEUIL, seuilLimite: SEUIL_LIMITE }],
      casExamines: cas,
      admisParLeJury: admis,
      dateCloture: d.dateCloture,
    });
  }
  return resultat;
}
