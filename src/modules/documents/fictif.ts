import "server-only";

import { createHash } from "node:crypto";

import { ErreurApi, reponseProbleme } from "@/lib/api/probleme";
import { deliberationFictive, situationsFictives } from "@/modules/deliberation/fictif";
import { dossierFictif } from "@/modules/deliberation/fictif-dossier";
import type { DeliberationVue, SituationVue } from "@/modules/deliberation/types";

import { exportStatistiquesFictif } from "./fictif-statistiques";
import { type LignePdf, pdfFictif, xlsxFictif } from "./formats-fictifs";
import { lireFiltres } from "./statistiques";
import { LISTES, type EtatListe, type ProcesVerbalVue } from "./types";

/**
 * API fictive de M8 (session fictive) : procès-verbaux en mémoire et fichiers d'exemple servis
 * par le relais. Mêmes règles et mêmes erreurs que l'API (module documents) ; fichiers minimaux.
 */

type Stockage = { pvs: ProcesVerbalVue[] };

const memoire = globalThis as typeof globalThis & { __delibera_documents_fictifs?: Stockage };
const SIGNABLE: DeliberationVue["statut"][] = ["EN_SEANCE", "CLOTUREE"];
const AUTEUR = "Session Exemple";
const maintenant = () => new Date().toISOString().slice(0, 19);

function erreur(status: number, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

/** Empreinte des résultats : change dès qu'une décision ou une version change. */
function empreinteContenu(deliberationId: number): string {
  const resultats = situationsFictives(deliberationId).map((s) => [s.id, s.etatRetenu]);
  return createHash("sha256").update(JSON.stringify(resultats)).digest("hex");
}

/** Abscisses des colonnes du PV : matricule, nom et prénom, crédits, décision. */
const COLONNES_PV = [0, 70, 250, 300];
/** Abscisses des colonnes des listes : n°, matricule, nom, prénom, crédits, observation. */
const COLONNES_LISTES = [0, 25, 85, 185, 285, 325];

function lignesPV(d: DeliberationVue, numero: string, version: number): LignePdf[] {
  return [
    `${d.cycleLibelle} - ${d.niveauCode} - ${d.anneeCode}`,
    `${numero} - version ${version}`,
    "",
    ["Matricule", "Nom et prénom", "Crédits", "Décision"],
    ...situationsFictives(d.id).map((s) => [
      s.matricule,
      `${s.nom} ${s.prenom}`,
      s.creditsAnnuels,
      s.etatRetenu,
    ]),
  ];
}

function pdfPV(d: DeliberationVue, numero: string, version: number): Uint8Array {
  return pdfFictif("PROCÈS-VERBAL DE DÉLIBÉRATION", lignesPV(d, numero, version), COLONNES_PV);
}

function nouveauPV(d: DeliberationVue, version: number, numero: string, id: number) {
  const pdf = pdfPV(d, numero, version);
  return {
    id,
    deliberationId: d.id,
    numero,
    version,
    projet: !SIGNABLE.includes(d.statut),
    dateGeneration: maintenant(),
    generePar: AUTEUR,
    taille: pdf.length,
    empreinteSha256: createHash("sha256").update(pdf).digest("hex"),
    empreinteContenu: empreinteContenu(d.id),
    dateSignature: null,
    signePar: null,
  } satisfies ProcesVerbalVue;
}

function stock(): Stockage {
  if (!memoire.__delibera_documents_fictifs) {
    // Ing 1 2025-2026, clôturée et publiée : PV version 1 signé.
    const d = deliberationFictive(3);
    const pv = nouveauPV(d, 1, "ECO-PV-2026-0003", 1);
    memoire.__delibera_documents_fictifs = {
      pvs: [
        { ...pv, dateGeneration: d.dateCloture!, dateSignature: d.dateCloture!, signePar: AUTEUR },
      ],
    };
  }
  return memoire.__delibera_documents_fictifs;
}

export function reinitialiserDocumentsFictifs(): void {
  memoire.__delibera_documents_fictifs = undefined;
}

export function procesVerbauxFictifs(deliberationId: number): ProcesVerbalVue[] {
  deliberationFictive(deliberationId);
  return structuredClone(
    stock()
      .pvs.filter((p) => p.deliberationId === deliberationId)
      .sort((a, b) => b.version - a.version),
  );
}

/**
 * Dernière version du PV signée et conforme aux résultats, comme le port SignaturePV de l'API
 * (décision 0046) : la publication l'exige.
 */
export function pvSigneAJourFictif(deliberationId: number): boolean {
  const derniere = procesVerbauxFictifs(deliberationId)[0];
  return (
    !!derniere?.dateSignature && derniere.empreinteContenu === empreinteContenu(deliberationId)
  );
}

export function genererPVFictif(deliberationId: number): ProcesVerbalVue {
  const d = deliberationFictive(deliberationId);
  if (d.statut === "EN_PREPARATION") {
    erreur(422, "TRANSITION_INTERDITE", "Le PV se génère après la pré-délibération.");
  }
  const derniere = procesVerbauxFictifs(deliberationId)[0];
  if (derniere?.dateSignature && derniere.empreinteContenu === empreinteContenu(deliberationId)) {
    erreur(
      422,
      "PV_DEJA_SIGNE",
      `La version ${derniere.version} du PV est signée et les résultats n'ont pas changé depuis.`,
    );
  }
  const numero = derniere?.numero ?? `ECO-PV-2026-${String(deliberationId).padStart(4, "0")}`;
  const id = Math.max(0, ...stock().pvs.map((p) => p.id)) + 1;
  const pv = nouveauPV(d, (derniere?.version ?? 0) + 1, numero, id);
  stock().pvs.push(pv);
  return structuredClone(pv);
}

export function signerPVFictif(pvId: number): ProcesVerbalVue {
  const pv =
    stock().pvs.find((p) => p.id === pvId) ?? erreur(404, "RESSOURCE_INTROUVABLE", "PV inconnu.");
  const d = deliberationFictive(pv.deliberationId);
  if (!SIGNABLE.includes(d.statut) || pv.projet) {
    erreur(422, "PV_NON_SIGNABLE", "Le PV se signe pendant la séance ou après la clôture.");
  }
  if (pv.dateSignature) erreur(422, "PV_NON_SIGNABLE", "Ce PV est déjà signé.");
  const derniere = procesVerbauxFictifs(pv.deliberationId)[0]!;
  if (pv.version !== derniere.version) {
    erreur(
      422,
      "PV_NON_SIGNABLE",
      `Seule la dernière version du PV (version ${derniere.version}) se signe.`,
    );
  }
  if (pv.empreinteContenu !== empreinteContenu(pv.deliberationId)) {
    erreur(
      422,
      "PV_NON_SIGNABLE",
      "Les résultats ont changé depuis la génération de ce PV : générez une nouvelle version.",
    );
  }
  Object.assign(pv, { dateSignature: maintenant(), signePar: AUTEUR });
  return structuredClone(pv);
}

const LIBELLES: Record<EtatListe, string> = {
  ADMIS: "Admis",
  SOUS_CONDITION: "Admis sous condition",
  AJOURNE: "Ajournés",
  BLOQUE_POUR_DETTE: "Bloqués pour dette",
};

function dansLaListe(s: SituationVue, etat: EtatListe): boolean {
  return etat === "ADMIS"
    ? s.etatRetenu === "ADMIS" || s.etatRetenu === "ADMIS_APRES_RATTRAPAGE"
    : s.etatRetenu === etat;
}

function fichier(nom: string, contenu: Uint8Array, type: string): Response {
  return new Response(contenu as BodyInit, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="${nom}"`,
      "content-length": String(contenu.length),
    },
  });
}

const PDF = "application/pdf";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function listes(deliberationId: number, parametres: URLSearchParams): Response {
  const d = deliberationFictive(deliberationId);
  const etat = parametres.get("etat");
  const format = parametres.get("format") ?? "pdf";
  if (etat && !LISTES.includes(etat as EtatListe)) {
    erreur(422, "LISTE_INCONNUE", `Pas de liste pour l'état ${etat}.`);
  }
  if (format !== "pdf" && format !== "xlsx") erreur(422, "FORMAT_INCONNU", "Format pdf ou xlsx.");
  if (d.statut !== "CLOTUREE") {
    erreur(
      422,
      "LISTES_INDISPONIBLES",
      "Les listes par décision se génèrent après la clôture de la délibération.",
    );
  }
  const etats = etat ? [etat as EtatListe] : [...LISTES];
  const situations = [...situationsFictives(deliberationId)].sort((a, b) =>
    `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr"),
  );
  const contenu = etats.map((e) => ({
    nom: LIBELLES[e],
    lignes: situations
      .filter((s) => dansLaListe(s, e))
      .map((s, i) => [
        i + 1,
        s.matricule,
        s.nom,
        s.prenom,
        s.creditsAnnuels,
        s.etatRetenu === "ADMIS_APRES_RATTRAPAGE" ? "Après rattrapage" : "",
      ]),
  }));
  const base = `listes-${d.niveauCode}-${d.anneeCode}${etat ? `-${etat}` : ""}`;
  if (format === "xlsx") {
    return fichier(
      `${base}.xlsx`,
      xlsxFictif(
        contenu.map((c) => ({
          nom: c.nom,
          lignes: [["N°", "Matricule", "Nom", "Prénom", "Crédits", "Observation"], ...c.lignes],
        })),
      ),
      XLSX,
    );
  }
  const lignes = contenu.flatMap((c): LignePdf[] => [
    "",
    `${c.nom} (${c.lignes.length})`,
    ["N°", "Matricule", "Nom", "Prénom", "Crédits", "Observation"],
    ...c.lignes,
  ]);
  return fichier(
    `${base}.pdf`,
    pdfFictif(`LISTES PAR DÉCISION - ${d.niveauCode} ${d.anneeCode}`, lignes, COLONNES_LISTES),
    PDF,
  );
}

function releve(situationId: number): Response {
  const dossier = dossierFictif(situationId);
  const s = dossier.situation;
  const lignes = [
    `${s.nom} ${s.prenom} - ${s.matricule}`,
    `Version ${s.version} de la situation`,
    `Crédits de l'année : ${s.creditsAnnuels} - cumulés : ${s.creditsCumules} - en dette : ${s.detteTotale}`,
    `Résultat retenu : ${s.etatRetenu}`,
    "",
    ...dossier.ues.map((u) => `${u.code}  ${u.libelle}  ${u.creditsAcquis}/${u.credits} crédits`),
    "",
    "Document d'information : seul le PV signé fait foi.",
  ];
  return fichier(
    `releve-${s.matricule}-v${s.version}.pdf`,
    pdfFictif("RELEVÉ DE SITUATION", lignes),
    PDF,
  );
}

/**
 * Réponse fictive du relais pour les fichiers de M8, ou `null` si la route n'en est pas un.
 * `chemin` commence par « v1 ».
 */
export function reponseFichierFictif(
  chemin: string[],
  parametres: URLSearchParams,
): Response | null {
  const [, a, id, b] = chemin;
  const n = Number(id);
  try {
    if (a === "proces-verbaux" && b === "fichier" && chemin.length === 4) {
      const pv =
        stock().pvs.find((p) => p.id === n) ?? erreur(404, "RESSOURCE_INTROUVABLE", "PV inconnu.");
      const d = deliberationFictive(pv.deliberationId);
      return fichier(`${pv.numero}-v${pv.version}.pdf`, pdfPV(d, pv.numero, pv.version), PDF);
    }
    if (a === "deliberations" && b === "listes" && chemin.length === 4)
      return listes(n, parametres);
    if (a === "situations" && b === "releve" && chemin.length === 4) return releve(n);
    if (a === "statistiques" && id === "export" && chemin.length === 3) {
      const filtres = lireFiltres(Object.fromEntries(parametres));
      return fichier("statistiques.xlsx", exportStatistiquesFictif(filtres), XLSX);
    }
    return null;
  } catch (e) {
    if (e instanceof ErreurApi) {
      return reponseProbleme({
        status: e.status,
        code: e.code,
        title: "Erreur",
        detail: e.probleme.detail,
      });
    }
    throw e;
  }
}
