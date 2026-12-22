import "server-only";

import { ErreurApi } from "@/lib/api/probleme";

import { introuvable, maintenant, stock, trouver } from "./fictif";
import type {
  EtatLigneRattrapage,
  LigneRattrapage,
  RattrapageVue,
  SaisieRattrapage,
  StatutNote,
} from "./types";

/**
 * Résultats de rattrapage de l'API fictive (décision 0032 de l'API). Mêmes règles et mêmes
 * erreurs : saisie, confirmation et exclusion avant la séance seulement, toutes ou aucune.
 * Données fictives.
 */

/** EC de la maquette fictive : code, libellé, UE. */
const ECS = [
  ["ISI1103-2", "Analyse 1", "ISI1103"],
  ["ISI1107-1", "Algorithmique 2", "ISI1107"],
  ["ISI1110-1", "Anglais 1", "ISI1110"],
  ["ISI1112-1", "Projet personnel", "ISI1112"],
  ["ISI1114-1", "Électronique", "ISI1114"],
  ["ISI1116-1", "Bases de données", "ISI1116"],
] as const;

const DATE_PRE_INITIALE = "2026-12-18T17:05:00";

type Note = {
  noteId: number;
  valeur: number | null;
  statut: StatutNote;
  dateSaisie: string;
  confirmee: boolean;
};

type Ligne = Omit<
  LigneRattrapage,
  "noteId" | "noteRattrapage" | "statut" | "dateSaisie" | "etat"
> & { note: Note | null };

type Stock = { lignes: Map<number, Ligne[]>; prochainId: number };

const memoire = globalThis as typeof globalThis & { __delibera_rattrapage_fictif?: Stock };

function lignesInitiales(deliberationId: number): { lignes: Ligne[]; prochainId: number } {
  const situations = stock().situations.get(deliberationId) ?? [];
  const lignes: Ligne[] = [];
  let noteId = deliberationId * 10_000 + 1;
  // Date de la pré-délibération fictive initiale : les notes se placent avant ou après elle.
  const datePre = DATE_PRE_INITIALE;
  situations.forEach((s, i) => {
    const manquants =
      s.creditsAnnuels >= 60 ? 0 : Math.min(3, Math.ceil((60 - s.creditsAnnuels) / 8));
    const base = {
      inscriptionAnnuelleId: s.inscriptionAnnuelleId,
      matricule: s.matricule,
      nom: s.nom,
      prenom: s.prenom,
    };
    for (let k = 0; k < manquants; k++) {
      const [codeEC, libelleEC, codeUE] = ECS[(i + k * 2) % ECS.length];
      const sn = Math.round((3 + ((i * 7 + k * 3) % 60) / 10) * 2) / 2;
      // Une ligne sur deux déjà saisie, quelques absences, les dernières après le calcul.
      const saisie = (i + k) % 2 === 0;
      const absent = saisie && (i + k) % 10 === 0;
      const apres = saisie && i % 9 === 0;
      lignes.push({
        ...base,
        inscriptionPedagogiqueId: s.inscriptionAnnuelleId * 10 + k,
        codeUE,
        codeEC,
        libelleEC,
        noteSessionNormale: sn,
        acquisSessionNormale: false,
        note: saisie
          ? {
              noteId: noteId++,
              valeur: absent ? null : Math.min(20, sn + 4 + (i % 4)),
              statut: absent ? "ABSENT" : "PRESENT",
              dateSaisie: apres ? decaler(datePre, 2) : decaler(datePre, -24),
              confirmee: false,
            }
          : null,
      });
    }
  });
  // Deux notes sur un EC acquis en session normale : signalées.
  for (const [i, valeur] of [
    [0, 13],
    [5, 9.5],
  ] as const) {
    const s = situations[i];
    if (!s) continue;
    lignes.push({
      inscriptionAnnuelleId: s.inscriptionAnnuelleId,
      matricule: s.matricule,
      nom: s.nom,
      prenom: s.prenom,
      inscriptionPedagogiqueId: s.inscriptionAnnuelleId * 10 + 9,
      codeUE: ECS[3][2],
      codeEC: ECS[3][0],
      libelleEC: ECS[3][1],
      noteSessionNormale: 12,
      acquisSessionNormale: true,
      note: {
        noteId: noteId++,
        valeur,
        statut: "PRESENT",
        dateSaisie: decaler(datePre, -12),
        confirmee: false,
      },
    });
  }
  return { lignes, prochainId: noteId };
}

/** Date UTC décalée de `heures`, au format de l'API. */
function decaler(date: string, heures: number): string {
  return new Date(Date.parse(date + "Z") + heures * 3_600_000).toISOString().slice(0, 19);
}

function donnees(): Stock {
  memoire.__delibera_rattrapage_fictif ??= { lignes: new Map(), prochainId: 900_000 };
  return memoire.__delibera_rattrapage_fictif;
}

/** Pour les tests. */
export function reinitialiserRattrapageFictif(): void {
  memoire.__delibera_rattrapage_fictif = undefined;
}

function lignesDe(deliberationId: number): Ligne[] {
  const d = donnees();
  let lignes = d.lignes.get(deliberationId);
  if (!lignes) {
    const initiales = lignesInitiales(deliberationId);
    lignes = initiales.lignes;
    d.prochainId = Math.max(d.prochainId, initiales.prochainId);
    d.lignes.set(deliberationId, lignes);
  }
  return lignes;
}

function etat(l: Ligne): EtatLigneRattrapage {
  if (!l.note) return "A_SAISIR";
  if (l.acquisSessionNormale) return l.note.confirmee ? "CONFIRMEE" : "SIGNALEE";
  if (l.note.statut === "ABSENT" || l.note.statut === "ABSENT_JUSTIFIE") return "ABSENTE";
  return "SAISIE";
}

function erreur(status: number, code: string, detail: string): never {
  throw new ErreurApi({ status, code, detail });
}

export function rattrapageFictif(deliberationId: number, saisit = true): RattrapageVue {
  const d = trouver(deliberationId);
  const calcule = d.parametres !== null;
  const lignes = calcule ? lignesDe(deliberationId) : [];
  const datePre = d.datePreDeliberation;
  return {
    deliberationId,
    statut: d.statut,
    modifiable: saisit && (d.statut === "EN_PREPARATION" || d.statut === "PRE_DELIBEREE"),
    calculDisponible: calcule,
    datePreDeliberation: datePre,
    notesApresCalcul: datePre
      ? lignes.filter((l) => l.note && l.note.dateSaisie > datePre).length
      : 0,
    lignes: lignes
      .map(({ note, ...l }) => ({
        ...l,
        noteId: note?.noteId ?? null,
        noteRattrapage: note?.valeur ?? null,
        statut: note?.statut ?? null,
        dateSaisie: note?.dateSaisie ?? null,
        etat: etat({ ...l, note }),
      }))
      .sort((a, b) => a.matricule.localeCompare(b.matricule) || a.codeEC.localeCompare(b.codeEC)),
  };
}

function ouverte(deliberationId: number) {
  const d = trouver(deliberationId);
  if (d.statut !== "EN_PREPARATION" && d.statut !== "PRE_DELIBEREE") {
    erreur(
      422,
      "RATTRAPAGE_CLOS",
      "La séance est ouverte ou la délibération est close : les notes de rattrapage ne changent plus.",
    );
  }
}

export function saisirRattrapageFictif(
  deliberationId: number,
  saisies: readonly SaisieRattrapage[],
): RattrapageVue {
  ouverte(deliberationId);
  const lignes = lignesDe(deliberationId);
  const cibles = saisies.map((s) => {
    const ligne = lignes.find((l) => l.inscriptionPedagogiqueId === s.inscriptionPedagogiqueId);
    if (!ligne) introuvable();
    const present = s.statut === "PRESENT";
    if (present !== (s.valeur !== null) || (s.valeur !== null && (s.valeur < 0 || s.valeur > 20))) {
      erreur(422, "NOTE_INVALIDE", `${ligne.matricule} · ${ligne.codeEC} : note invalide.`);
    }
    return { ligne, s };
  });
  // Toutes ou aucune : on n'écrit qu'après avoir tout contrôlé.
  const d = donnees();
  for (const { ligne, s } of cibles) {
    const meme = ligne.note && ligne.note.statut === s.statut && ligne.note.valeur === s.valeur;
    if (meme) continue;
    ligne.note = {
      noteId: d.prochainId++,
      valeur: s.valeur,
      statut: s.statut,
      dateSaisie: maintenant(),
      confirmee: false,
    };
  }
  return rattrapageFictif(deliberationId);
}

function signalee(deliberationId: number, noteId: number, etats: EtatLigneRattrapage[]): Ligne {
  ouverte(deliberationId);
  const ligne = lignesDe(deliberationId).find((l) => l.note?.noteId === noteId);
  if (!ligne || !etats.includes(etat(ligne))) {
    erreur(
      422,
      "NOTE_NON_SIGNALEE",
      "Cette note de rattrapage ne porte pas sur un EC acquis en session normale, ou elle a déjà été traitée.",
    );
  }
  return ligne;
}

export function confirmerRattrapageFictif(deliberationId: number, noteId: number): RattrapageVue {
  signalee(deliberationId, noteId, ["SIGNALEE"]).note!.confirmee = true;
  return rattrapageFictif(deliberationId);
}

export function exclureRattrapageFictif(deliberationId: number, noteId: number): RattrapageVue {
  const ligne = signalee(deliberationId, noteId, ["SIGNALEE", "CONFIRMEE"]);
  const lignes = lignesDe(deliberationId);
  // EC acquis : sans note, la ligne n'est plus attendue.
  lignes.splice(lignes.indexOf(ligne), 1);
  return rattrapageFictif(deliberationId);
}
