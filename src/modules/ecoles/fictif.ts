import "server-only";

import type { DonneesNouvelleEcole, Ecole } from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : trois écoles
 * inventées, dont une suspendue. Les modifications vivent en mémoire jusqu'au redémarrage du
 * serveur de développement. Les refus imitent ceux de l'API (code ou adresse déjà pris, motif
 * absent) pour essayer l'écran ; ils ne remplacent pas les contrôles de l'API.
 */

type Stockage = { ecoles: Ecole[]; adresses: Set<string> };

export type EchecFictif = "INTROUVABLE" | "CODE_PRIS" | "EMAIL_PRIS";

function initial(): Stockage {
  const ecole = (
    id: number,
    code: string,
    nom: string,
    statut: Ecole["statut"],
    dateAdhesion: string,
    doubleAuthentification: boolean,
    [actifs, enAttenteActivation, desactives]: [number, number, number],
  ): Ecole => ({
    id,
    code,
    nom,
    sigle: code,
    statut,
    dateAdhesion,
    fuseauHoraire: "Africa/Douala",
    doubleAuthentification,
    comptes: {
      actifs,
      enAttenteActivation,
      desactives,
      total: actifs + enAttenteActivation + desactives,
    },
  });
  return {
    ecoles: [
      ecole(1, "ECO", "École d’exemple", "ACTIVE", "2026-09-01", true, [42, 3, 2]),
      ecole(2, "ISF", "Institut supérieur fictif", "ACTIVE", "2026-10-15", false, [0, 1, 0]),
      ecole(3, "EDT", "École de test", "SUSPENDUE", "2026-09-20", false, [5, 0, 1]),
    ],
    adresses: new Set(["admin@eco.exemple.test"]),
  };
}

const memoire = globalThis as typeof globalThis & { __delibera_ecoles_fictives?: Stockage };

function stock(): Stockage {
  memoire.__delibera_ecoles_fictives ??= initial();
  return memoire.__delibera_ecoles_fictives;
}

export function ecolesFictives(): Ecole[] {
  return stock().ecoles;
}

export function creerEcoleFictive(donnees: DonneesNouvelleEcole): { id: number } | EchecFictif {
  const { ecoles, adresses } = stock();
  if (ecoles.some((e) => e.code === donnees.code)) return "CODE_PRIS";
  if (adresses.has(donnees.administrateur.email)) return "EMAIL_PRIS";
  const id = Math.max(0, ...ecoles.map((e) => e.id)) + 1;
  ecoles.push({
    id,
    code: donnees.code,
    nom: donnees.nom,
    sigle: donnees.sigle,
    statut: "ACTIVE",
    dateAdhesion: new Date().toISOString().slice(0, 10),
    fuseauHoraire: donnees.fuseauHoraire ?? "Africa/Douala",
    doubleAuthentification: donnees.doubleAuthentification,
    // Le premier administrateur attend son lien d'activation.
    comptes: { actifs: 0, enAttenteActivation: 1, desactives: 0, total: 1 },
  });
  adresses.add(donnees.administrateur.email);
  return { id };
}

export function changerStatutFictif(id: number, statut: Ecole["statut"]): boolean {
  const ecole = stock().ecoles.find((e) => e.id === id);
  if (!ecole) return false;
  ecole.statut = statut;
  return true;
}
