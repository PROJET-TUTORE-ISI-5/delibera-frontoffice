import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import { deliberationsFictives, situationsFictives } from "@/modules/deliberation/fictif";

import type { AccesEtudiant, CodeAccesEmis, StatutAcces } from "./types";

/**
 * Accès étudiants en session fictive : inscrits de la délibération fictive de l'année et du
 * niveau, états gardés en mémoire jusqu'au redémarrage.
 */

const ETATS = new Map<number, { statut: StatutAcces; codeExpireLe: string | null }>();
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function reinitialiserAccesFictifs(): void {
  ETATS.clear();
}

function inscrits(anneeId: number, niveauId: number) {
  const d = deliberationsFictives({ anneeId, niveauId })[0];
  if (!d) {
    throw new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE", detail: "Aucun inscrit." });
  }
  return situationsFictives(d.id)
    .map((s) => ({ etudiantId: s.inscriptionAnnuelleId, ...s }))
    .sort((a, b) => a.nom.localeCompare(b.nom) || a.prenom.localeCompare(b.prenom));
}

function etat(etudiantId: number, i: number) {
  // Quelques accès déjà actifs, pour montrer chaque état.
  return (
    ETATS.get(etudiantId) ??
    (i % 4 === 0
      ? { statut: "ACTIF" as const, codeExpireLe: null }
      : { statut: "SANS_ACCES" as const, codeExpireLe: null })
  );
}

export function accesFictifs(anneeId: number, niveauId: number): AccesEtudiant[] {
  return inscrits(anneeId, niveauId).map((s, i) => ({
    etudiantId: s.etudiantId,
    matricule: s.matricule,
    nom: s.nom,
    prenom: s.prenom,
    ...etat(s.etudiantId, i),
    derniereConnexion: etat(s.etudiantId, i).statut === "ACTIF" ? "2026-12-20T08:30:00Z" : null,
  }));
}

function nouveauCode(): string {
  const c = Array.from({ length: 8 }, () => ALPHABET[Math.floor(Math.random() * 31)]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

const dans30Jours = () => new Date(Date.now() + 30 * 86_400_000).toISOString();

export function emettreCodesFictifs(anneeId: number, niveauId: number, tous: boolean): number {
  const cibles = accesFictifs(anneeId, niveauId).filter(
    (a) => tous || a.statut === "SANS_ACCES" || a.statut === "CODE_EXPIRE",
  );
  if (cibles.length === 0) {
    throw new ErreurApi({
      status: 422,
      code: "AUCUN_CODE_A_EMETTRE",
      detail: "Tous les étudiants de ce niveau ont déjà un accès actif ou un code en attente.",
    });
  }
  for (const a of cibles) {
    ETATS.set(a.etudiantId, {
      statut: a.statut === "ACTIF" ? "ACTIF" : "CODE_EN_ATTENTE",
      codeExpireLe: dans30Jours(),
    });
  }
  return cibles.length;
}

export function emettreCodeFictif(etudiantId: number): CodeAccesEmis {
  for (const d of deliberationsFictives({})) {
    const s = situationsFictives(d.id).find((x) => x.inscriptionAnnuelleId === etudiantId);
    if (s) {
      const expireLe = dans30Jours();
      const actuel = ETATS.get(etudiantId)?.statut;
      ETATS.set(etudiantId, {
        statut: actuel === "ACTIF" ? "ACTIF" : "CODE_EN_ATTENTE",
        codeExpireLe: expireLe,
      });
      return {
        etudiantId,
        matricule: s.matricule,
        nom: s.nom,
        prenom: s.prenom,
        codeEcole: "ECO",
        code: nouveauCode(),
        expireLe,
      };
    }
  }
  throw new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE", detail: "Étudiant inconnu." });
}
