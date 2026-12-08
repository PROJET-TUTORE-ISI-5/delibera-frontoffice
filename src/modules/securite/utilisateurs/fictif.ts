import "server-only";

import { planifierAffectations, type AffectationDemandee } from "./affectations";
import type {
  Affectation,
  CompteDetail,
  CompteResume,
  DonneesAffectation,
  DonneesCompte,
  DonneesIdentite,
  OptionsAffectation,
  StatutCompte,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : de quoi essayer l'écran
 * sans l'API, avec les formes de ses réponses. Noms inventés, adresses en .test.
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
    { id: 11, type: "NIVEAU", libelle: "Ing 1 · Cycle Ingénieur" },
    { id: 12, type: "NIVEAU", libelle: "Ing 2 · Cycle Ingénieur" },
    { id: 13, type: "NIVEAU", libelle: "Ing 3 · Cycle Ingénieur" },
    { id: 14, type: "NIVEAU", libelle: "Ing 4 · Cycle Ingénieur" },
    { id: 15, type: "NIVEAU", libelle: "Ing 5 · Cycle Ingénieur" },
  ],
};

const HEURE = 60 * 60 * 1000;
const ilYA = (heures: number) => new Date(Date.now() - heures * HEURE).toISOString();
const dans = (minutes: number) => new Date(Date.now() + minutes * 60 * 1000).toISOString();
const aujourdhui = () => new Date().toISOString().slice(0, 10);

let prochainId = 100;

function affectation(d: DonneesAffectation): Affectation {
  const role = OPTIONS_FICTIVES.roles.find((r) => r.id === d.roleId)!;
  const perimetre = OPTIONS_FICTIVES.perimetres.find(
    (p) => p.type === d.typePerimetre && p.id === d.perimetreId,
  );
  const jour = aujourdhui();
  return {
    id: prochainId++,
    roleId: d.roleId,
    roleCode: role.code,
    roleLibelle: role.libelle,
    typePerimetre: d.typePerimetre,
    perimetreId: d.typePerimetre === "ECOLE" ? null : d.perimetreId,
    perimetreLibelle:
      d.typePerimetre === "ECOLE" ? OPTIONS_FICTIVES.ecole : (perimetre?.libelle ?? null),
    dateDebut: d.dateDebut,
    dateFin: d.dateFin,
    valide: d.dateDebut <= jour && (d.dateFin === null || d.dateFin >= jour),
  };
}

const role = (
  roleId: number,
  typePerimetre: Affectation["typePerimetre"],
  perimetreId: number | null,
  dateDebut: string,
  dateFin: string | null = null,
) => affectation({ roleId, typePerimetre, perimetreId, dateDebut, dateFin });

function compte(
  id: number,
  prenom: string,
  nom: string,
  statut: StatutCompte,
  affectations: Affectation[],
  derniereConnexion: string | null = null,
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
    creeLe: "2025-09-02T09:00:00Z",
    derniereConnexion,
    nbEchecs: 0,
    verrouilleJusqua: null,
    sessionsOuvertes: statut === "ACTIF" && derniereConnexion ? 1 : 0,
    doubleAuthentificationExigee: true,
    totpEnregistreLe: derniereConnexion ? "2026-07-16T08:00:00Z" : null,
    affectations,
    jurys: [],
    ...complement,
  };
}

function comptesInitiaux(): CompteDetail[] {
  return [
    compte(0, "Session", "Exemple", "ACTIF", [role(1, "ECOLE", null, "2025-09-01")], ilYA(1), {
      email: "session.fictive@exemple.cm",
    }),
    compte(1, "Marie", "Koné", "ACTIF", [role(2, "CYCLE", 2, "2025-09-01")], ilYA(2), {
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
        role(2, "NIVEAU", 13, "2026-09-01", "2027-08-31"),
        role(3, "ECOLE", null, "2026-09-01", "2027-07-31"),
      ],
      null,
      { creeLe: ilYA(48) },
    ),
    compte(
      3,
      "Clarisse",
      "Fotso",
      "VERROUILLE",
      [role(2, "CYCLE", 1, "2025-09-01")],
      ilYA(24 * 11),
      { verrouilleJusqua: dans(12), nbEchecs: 5 },
    ),
    compte(4, "Aline", "Ewane", "ACTIF", [role(2, "ECOLE", null, "2025-09-01")], ilYA(24 * 13)),
    compte(5, "Hervé", "Talla", "DESACTIVE", [role(2, "CYCLE", 3, "2025-09-01")], ilYA(24 * 93)),
    compte(6, "Sandrine", "Mvogo", "ACTIF", [role(2, "NIVEAU", 11, "2025-09-01")], ilYA(20)),
    compte(7, "Paul", "Mbida", "ACTIF", [role(4, "CYCLE", 2, "2026-10-02")], ilYA(30), {
      totpEnregistreLe: null,
    }),
  ];
}

// Conservé entre les rechargements du serveur de développement (modules rechargés à chaud).
const memoire = globalThis as typeof globalThis & { __delibera_comptes_fictifs?: CompteDetail[] };

function comptesFictifs(): CompteDetail[] {
  memoire.__delibera_comptes_fictifs ??= comptesInitiaux();
  return memoire.__delibera_comptes_fictifs;
}

/** Comme GET /utilisateurs : seuls les libellés des rôles valables aujourd'hui. */
export function resumesFictifs(): CompteResume[] {
  return comptesFictifs().map((c) => ({
    id: c.id,
    prenom: c.prenom,
    nom: c.nom,
    email: c.email,
    statut: c.statut,
    derniereConnexion: c.derniereConnexion,
    roles: c.affectations.filter((a) => a.valide).map((a) => a.roleLibelle),
  }));
}

export function compteFictif(id: number): CompteDetail | undefined {
  return comptesFictifs().find((c) => c.id === id);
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
    donnees.affectations.map(affectation),
    null,
    { email: donnees.email, creeLe: new Date().toISOString() },
  );
  comptes.unshift(nouveau);
  return nouveau;
}

/** Simule PATCH /utilisateurs/{id}, puis les ajouts et retraits d'affectations. */
export function modifierCompteFictif(
  id: number,
  identite: DonneesIdentite,
  demandees: readonly AffectationDemandee[],
): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  const plan = planifierAffectations(c.affectations, demandees);
  Object.assign(c, identite, {
    affectations: [
      ...c.affectations.filter((a) => !plan.aRetirer.includes(a.id)),
      ...plan.aAjouter.map(({ donnees }) => affectation(donnees)),
    ],
  });
  return c;
}

export function changerStatutFictif(id: number, statut: StatutCompte): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  c.statut = statut;
  if (statut !== "VERROUILLE") c.verrouilleJusqua = null;
  if (statut === "DESACTIVE") c.sessionsOuvertes = 0;
  if (statut === "ACTIF") c.nbEchecs = 0;
  return c;
}

export function reinitialiserDoubleAuthentificationFictive(id: number): CompteDetail | undefined {
  const c = compteFictif(id);
  if (!c) return undefined;
  c.totpEnregistreLe = null;
  c.sessionsOuvertes = 0;
  return c;
}
