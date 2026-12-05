import "server-only";

import type {
  Affectation,
  CompteDetail,
  DonneesCompte,
  OptionsAffectation,
  StatutCompte,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : de quoi construire et
 * essayer l'écran avant que l'API expose /utilisateurs. Noms inventés, adresses en .test.
 * Les modifications vivent en mémoire jusqu'au redémarrage du serveur de développement.
 */

export const OPTIONS_FICTIVES: OptionsAffectation = {
  ecole: "École d'exemple",
  roles: [
    { id: 1, code: "ADMIN_ECOLE", libelle: "Administrateur d’école" },
    { id: 2, code: "GESTIONNAIRE", libelle: "Gestionnaire académique" },
    { id: 3, code: "AUDITEUR", libelle: "Auditeur" },
    { id: 4, code: "RESPONSABLE_CYCLE", libelle: "Responsable de cycle" },
  ],
  perimetres: [
    { id: 1, type: "CYCLE", libelle: "Cycle Licence" },
    { id: 2, type: "CYCLE", libelle: "Cycle Ingénieur" },
    { id: 3, type: "CYCLE", libelle: "Cycle Master" },
    { id: 11, type: "NIVEAU", libelle: "Ing 1" },
    { id: 12, type: "NIVEAU", libelle: "Ing 2" },
    { id: 13, type: "NIVEAU", libelle: "Ing 3" },
    { id: 14, type: "NIVEAU", libelle: "Ing 4" },
    { id: 15, type: "NIVEAU", libelle: "Ing 5" },
  ],
};

const HEURE = 60 * 60 * 1000;
const ilYA = (heures: number) => new Date(Date.now() - heures * HEURE).toISOString();
const dans = (minutes: number) => new Date(Date.now() + minutes * 60 * 1000).toISOString();

let prochainId = 100;

function affectation(
  roleId: number,
  typePerimetre: Affectation["typePerimetre"],
  perimetreId: number | undefined,
  debut: string,
  fin?: string,
): Affectation {
  const role = OPTIONS_FICTIVES.roles.find((r) => r.id === roleId)!;
  const perimetre = OPTIONS_FICTIVES.perimetres.find((p) => p.id === perimetreId);
  return {
    id: prochainId++,
    roleId,
    roleCode: role.code,
    role: role.libelle,
    typePerimetre,
    perimetreId: typePerimetre === "ECOLE" ? undefined : perimetreId,
    perimetre: typePerimetre === "ECOLE" ? undefined : perimetre?.libelle,
    debut,
    fin,
  };
}

function compte(
  id: number,
  prenom: string,
  nom: string,
  statut: StatutCompte,
  affectations: Affectation[],
  derniereConnexion?: string,
  complement: Partial<CompteDetail> = {},
): CompteDetail {
  return {
    id,
    prenom,
    nom,
    email: `${prenom.charAt(0)}.${nom}@exemple.test`
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase(),
    statut,
    affectations,
    derniereConnexion,
    creeLe: "2025-09-02T09:00:00Z",
    creePar: "S. Exemple",
    echecsDepuisConnexion: 0,
    sessionsOuvertes: statut === "ACTIF" && derniereConnexion ? 1 : 0,
    jurys: [],
    doubleAuthentification: {
      exigee: true,
      enregistreeLe: derniereConnexion ? "2026-07-16" : undefined,
    },
    ...complement,
  };
}

function comptesInitiaux(): CompteDetail[] {
  return [
    compte(
      0,
      "Session",
      "Exemple",
      "ACTIF",
      [affectation(1, "ECOLE", undefined, "2025-09-01")],
      ilYA(1),
      {
        email: "session.fictive@exemple.cm",
      },
    ),
    compte(1, "Marie", "Koné", "ACTIF", [affectation(2, "CYCLE", 2, "2025-09-01")], ilYA(2), {
      jurys: [
        { deliberationId: 1, libelle: "Ing 1 · 2025-2026", qualite: "PRESIDENT", etat: "CLOTUREE" },
        {
          deliberationId: 5,
          libelle: "Ing 5 · 2025-2026",
          qualite: "PRESIDENT",
          etat: "EN_PREPARATION",
        },
      ],
    }),
    compte(
      2,
      "Joseph",
      "Nana",
      "EN_ATTENTE_ACTIVATION",
      [
        affectation(2, "NIVEAU", 13, "2026-09-01", "2027-08-31"),
        affectation(3, "ECOLE", undefined, "2026-09-01", "2027-07-31"),
      ],
      undefined,
      { creeLe: ilYA(48) },
    ),
    compte(
      3,
      "Clarisse",
      "Fotso",
      "VERROUILLE",
      [affectation(2, "CYCLE", 1, "2025-09-01")],
      ilYA(24 * 11),
      {
        verrouilleJusqua: dans(12),
        echecsDepuisConnexion: 5,
      },
    ),
    compte(
      4,
      "Aline",
      "Ewane",
      "ACTIF",
      [affectation(2, "ECOLE", undefined, "2025-09-01")],
      ilYA(24 * 13),
    ),
    compte(
      5,
      "Hervé",
      "Talla",
      "DESACTIVE",
      [affectation(2, "CYCLE", 3, "2025-09-01")],
      ilYA(24 * 93),
    ),
    compte(6, "Sandrine", "Mvogo", "ACTIF", [affectation(2, "NIVEAU", 11, "2025-09-01")], ilYA(20)),
    compte(7, "Paul", "Mbida", "ACTIF", [affectation(4, "CYCLE", 2, "2026-10-02")], ilYA(30), {
      doubleAuthentification: { exigee: true },
    }),
  ];
}

// Conservé entre les rechargements du serveur de développement (modules rechargés à chaud).
const memoire = globalThis as typeof globalThis & { __delibera_comptes_fictifs?: CompteDetail[] };

export function comptesFictifs(): CompteDetail[] {
  memoire.__delibera_comptes_fictifs ??= comptesInitiaux();
  return memoire.__delibera_comptes_fictifs;
}

export function compteFictif(id: number): CompteDetail | undefined {
  return comptesFictifs().find((c) => c.id === id);
}

function affectationsDepuis(donnees: DonneesCompte): Affectation[] {
  return donnees.affectations.map((a) =>
    affectation(a.roleId, a.typePerimetre, a.perimetreId, a.debut, a.fin),
  );
}

/** Simule POST /utilisateurs ; renvoie undefined si l'adresse est déjà utilisée. */
export function creerCompteFictif(donnees: DonneesCompte): CompteDetail | undefined {
  const comptes = comptesFictifs();
  if (comptes.some((c) => c.email === donnees.email)) return undefined;
  const nouveau = compte(
    prochainId++,
    donnees.prenom,
    donnees.nom,
    "EN_ATTENTE_ACTIVATION",
    affectationsDepuis(donnees),
    undefined,
    {
      email: donnees.email,
      creeLe: new Date().toISOString(),
    },
  );
  comptes.unshift(nouveau);
  return nouveau;
}

export function modifierCompteFictif(id: number, donnees: DonneesCompte): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  Object.assign(c, {
    prenom: donnees.prenom,
    nom: donnees.nom,
    affectations: affectationsDepuis(donnees),
  });
  return c;
}

export function changerStatutFictif(id: number, statut: StatutCompte): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  c.statut = statut;
  if (statut !== "VERROUILLE") c.verrouilleJusqua = undefined;
  if (statut === "DESACTIVE") c.sessionsOuvertes = 0;
  if (statut === "ACTIF") c.echecsDepuisConnexion = 0;
  return c;
}

export function reinitialiserDoubleAuthentificationFictive(id: number): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  c.doubleAuthentification = { exigee: c.doubleAuthentification.exigee };
  c.sessionsOuvertes = 0;
  return c;
}
