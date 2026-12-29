import "server-only";

import { aUnLogoFictif } from "./fictif-logo";

import type {
  Administrateur,
  AdministrateurRequete,
  DonneesNouvelleEcole,
  Ecole,
  EcoleCouranteReponse,
  FicheEcole,
  Historique,
  ModifierEcoleRequete,
  ParametrerEcoleRequete,
  UtilisationPlateforme,
} from "./types";

/**
 * Données fictives de DELIBERA_SESSION_FICTIVE (développement seulement) : trois écoles
 * inventées, dont une suspendue, avec leur administrateur, leur historique et leurs connexions.
 * Les modifications vivent en mémoire jusqu'au redémarrage du serveur de développement. Les refus
 * imitent ceux de l'API (code ou adresse déjà pris, motif absent) pour essayer l'écran ; ils ne
 * remplacent pas les contrôles de l'API.
 */

type Details = {
  /** Du plus ancien au plus récent, comme l'API (décision 0045). */
  administrateurs: Administrateur[];
  /** De la plus récente à la plus ancienne, comme l'API. */
  historique: Historique[];
  /** Connexions réussies des derniers mois, du plus ancien au mois en cours. */
  connexions: number[];
};

type Stockage = { ecoles: Ecole[]; details: Map<number, Details>; adresses: Set<string> };

export type EchecFictif = "INTROUVABLE" | "CODE_PRIS" | "EMAIL_PRIS" | "DEJA_ACTIF";

/** Code de l'école de la session fictive (MOI_FICTIF du module securite). */
const CODE_ECOLE_SESSION = "ECO";

/** Comme VuesEcole.SOURCES_EN_ATTENTE de l'API : vide depuis que M7 et M8 donnent leurs volumes. */
const SOURCES_EN_ATTENTE: string[] = [];

/** Délibérations fictives par école et par statut (VolumesDeliberations de l'API). */
const DELIBERATIONS: Record<number, Record<string, number>> = {
  1: { EN_SEANCE: 2, PRE_DELIBEREE: 1, CLOTUREE: 6 },
  3: { CLOTUREE: 3 },
};

/** Délibérations non clôturées, comme deliberationsEnCours de l'API. */
const enCours = (parStatut: Record<string, number> = {}) =>
  Object.entries(parStatut)
    .filter(([statut]) => statut !== "CLOTUREE")
    .reduce((total, [, n]) => total + n, 0);

/** Octets des PV stockés : environ 380 Ko par délibération, clôturée ou non. */
const octetsPv = (parStatut: Record<string, number> = {}) =>
  Object.values(parStatut).reduce((total, n) => total + n, 0) * 380_000;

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
  const administrateur = (
    id: number,
    prenom: string,
    code: string,
    statut: Administrateur["statut"],
    derniereConnexion: string | null,
    applicationEnregistree: boolean,
  ): Administrateur => ({
    id,
    prenom,
    nom: "Fictif",
    email: `admin@${code.toLowerCase()}.exemple.test`,
    statut,
    derniereConnexion,
    applicationEnregistree,
    enAttente: statut === "EN_ATTENTE_ACTIVATION",
  });
  const creation = (date: string, code: string): Historique => ({
    action: "ECOLE_CREEE",
    date,
    auteurId: 1,
    resume: `Code ${code}, fuseau Africa/Douala`,
    motif: null,
  });
  return {
    ecoles: [
      ecole(1, "ECO", "École d’exemple", "ACTIVE", "2026-09-01", true, [42, 3, 2]),
      ecole(2, "ISF", "Institut supérieur fictif", "ACTIVE", "2026-10-15", false, [0, 1, 0]),
      ecole(3, "EDT", "École de test", "SUSPENDUE", "2026-09-20", false, [5, 0, 1]),
    ],
    details: new Map([
      [
        1,
        {
          administrateurs: [
            administrateur(101, "Awa", "ECO", "ACTIF", "2026-12-07T16:42:00Z", true),
          ],
          historique: [creation("2026-09-01T08:00:00Z", "ECO")],
          connexions: [310, 820, 860, 790, 930, 1080],
        },
      ],
      [
        2,
        {
          administrateurs: [
            administrateur(102, "Paul", "ISF", "EN_ATTENTE_ACTIVATION", null, false),
          ],
          historique: [creation("2026-10-15T09:30:00Z", "ISF")],
          connexions: [0, 0, 0, 0, 0, 0],
        },
      ],
      [
        3,
        {
          administrateurs: [
            administrateur(103, "Lina", "EDT", "ACTIF", "2026-11-28T15:10:00Z", false),
          ],
          historique: [
            {
              action: "ECOLE_SUSPENDUE",
              date: "2026-11-30T09:00:00Z",
              auteurId: 1,
              resume: "Sessions de l’école fermées",
              motif: "Fin de la période d’essai (données fictives).",
            },
            creation("2026-09-20T10:00:00Z", "EDT"),
          ],
          connexions: [0, 0, 120, 140, 90, 0],
        },
      ],
    ]),
    adresses: new Set([
      "admin@eco.exemple.test",
      "admin@isf.exemple.test",
      "admin@edt.exemple.test",
    ]),
  };
}

const memoire = globalThis as typeof globalThis & { __delibera_ecoles_fictives?: Stockage };

function stock(): Stockage {
  memoire.__delibera_ecoles_fictives ??= initial();
  return memoire.__delibera_ecoles_fictives;
}

function details(id: number): Details {
  const s = stock();
  let d = s.details.get(id);
  if (!d) {
    d = { administrateurs: [], historique: [], connexions: [] };
    s.details.set(id, d);
  }
  return d;
}

/** Pour le logo fictif (fictif-logo.ts) : même historique que l'API (ECOLE_MODIFIEE). */
export function journaliserFictif(id: number, resume: string) {
  journaliser(id, "ECOLE_MODIFIEE", resume);
}

function journaliser(id: number, action: string, resume: string, motif: string | null = null) {
  details(id).historique.unshift({
    action,
    date: new Date().toISOString(),
    auteurId: 1,
    resume,
    motif,
  });
}

export function ecolesFictives(): Ecole[] {
  return stock().ecoles;
}

/** Comme l'API (décision 0034) : la liste et la fiche disent si un logo est déposé. */
export function ecolesFictivesAvecLogo(): Ecole[] {
  return stock().ecoles.map((e) => ({ ...e, logo: aUnLogoFictif(e.id) }));
}

export function creerEcoleFictive(donnees: DonneesNouvelleEcole): { id: number } | EchecFictif {
  const { ecoles, adresses } = stock();
  if (ecoles.some((e) => e.code === donnees.code)) return "CODE_PRIS";
  if (adresses.has(donnees.administrateur.email)) return "EMAIL_PRIS";
  const id = Math.max(0, ...ecoles.map((e) => e.id)) + 1;
  const fuseauHoraire = donnees.fuseauHoraire ?? "Africa/Douala";
  ecoles.push({
    id,
    code: donnees.code,
    nom: donnees.nom,
    sigle: donnees.sigle,
    statut: "ACTIVE",
    dateAdhesion: new Date().toISOString().slice(0, 10),
    fuseauHoraire,
    doubleAuthentification: donnees.doubleAuthentification,
    // Le premier administrateur attend son lien d'activation.
    comptes: { actifs: 0, enAttenteActivation: 1, desactives: 0, total: 1 },
  });
  adresses.add(donnees.administrateur.email);
  stock().details.set(id, {
    administrateurs: [enAttente(1000 + id, donnees.administrateur)],
    historique: [],
    connexions: [],
  });
  journaliser(id, "ECOLE_CREEE", `Code ${donnees.code}, fuseau ${fuseauHoraire}`);
  return { id };
}

function enAttente(id: number, identite: AdministrateurRequete): Administrateur {
  return {
    id,
    ...identite,
    statut: "EN_ATTENTE_ACTIVATION",
    derniereConnexion: null,
    applicationEnregistree: false,
    enAttente: true,
  };
}

/**
 * Décision 0045 : un administrateur de plus, en attente de son lien. La session fictive n'a pas
 * d'autre école : une adresse déjà prise est refusée, comme l'API pour un compte de l'école.
 */
export function inviterAdministrateurFictif(
  id: number,
  identite: AdministrateurRequete,
): Administrateur | EchecFictif {
  const s = stock();
  const ecole = s.ecoles.find((e) => e.id === id);
  if (!ecole) return "INTROUVABLE";
  if (s.adresses.has(identite.email)) return "EMAIL_PRIS";
  const d = details(id);
  const administrateur = enAttente(
    Math.max(1000, ...[...s.details.values()].flatMap((x) => x.administrateurs.map((a) => a.id))) +
      1,
    identite,
  );
  d.administrateurs.push(administrateur);
  s.adresses.add(identite.email);
  compter(ecole, 1);
  journaliser(
    id,
    "ECOLE_ADMINISTRATEUR_INVITE",
    `Compte ${administrateur.id} ; EN_ATTENTE_ACTIVATION`,
  );
  return structuredClone(administrateur);
}

/** Décision 0045 : corrige un administrateur qui n'a pas encore rejoint l'école. */
export function remplacerAdministrateurFictif(
  id: number,
  utilisateurId: number,
  identite: AdministrateurRequete,
): Administrateur | EchecFictif {
  const s = stock();
  const administrateur = details(id).administrateurs.find((a) => a.id === utilisateurId);
  if (!administrateur) return "INTROUVABLE";
  if (!administrateur.enAttente) return "DEJA_ACTIF";
  if (identite.email !== administrateur.email && s.adresses.has(identite.email)) {
    return "EMAIL_PRIS";
  }
  s.adresses.delete(administrateur.email);
  s.adresses.add(identite.email);
  Object.assign(administrateur, identite);
  journaliser(
    id,
    "ECOLE_ADMINISTRATEUR_REMPLACE",
    `Compte ${utilisateurId} ; EN_ATTENTE_ACTIVATION`,
  );
  return structuredClone(administrateur);
}

/** Décision 0045 : renvoie le lien d'un administrateur en attente. */
export function renvoyerLienAdministrateurFictif(
  id: number,
  utilisateurId: number,
): Administrateur | EchecFictif {
  const administrateur = details(id).administrateurs.find((a) => a.id === utilisateurId);
  if (!administrateur) return "INTROUVABLE";
  if (!administrateur.enAttente) return "DEJA_ACTIF";
  journaliser(
    id,
    "ECOLE_LIEN_ADMINISTRATEUR_RENVOYE",
    `Compte ${utilisateurId} ; ${administrateur.statut}`,
  );
  return structuredClone(administrateur);
}

function compter(ecole: Ecole, enAttenteActivation: number) {
  const c = ecole.comptes ?? { actifs: 0, enAttenteActivation: 0, desactives: 0, total: 0 };
  ecole.comptes = {
    ...c,
    enAttenteActivation: c.enAttenteActivation + enAttenteActivation,
    total: c.total + enAttenteActivation,
  };
}

/** Comme l'API : suspendre une école suspendue, ou réactiver une école active, ne fait rien. */
export function changerStatutFictif(id: number, statut: Ecole["statut"], motif?: string): boolean {
  const ecole = stock().ecoles.find((e) => e.id === id);
  if (!ecole) return false;
  if (ecole.statut === statut) return true;
  ecole.statut = statut;
  if (statut === "SUSPENDUE") {
    journaliser(id, "ECOLE_SUSPENDUE", "Sessions de l’école fermées", motif ?? null);
  } else {
    journaliser(id, "ECOLE_REACTIVEE", "Connexions de nouveau permises");
  }
  return true;
}

const LIBELLES_CHAMPS: Record<string, string> = {
  nom: "nom",
  sigle: "sigle",
  fuseauHoraire: "fuseau horaire",
  doubleAuthentification: "double authentification",
};

/** Applique un PATCH ; journalisé seulement s'il change quelque chose, comme l'API. */
function appliquer(ecole: Ecole, corps: ParametrerEcoleRequete): string[] {
  const changes = Object.entries(corps).filter(
    ([champ, valeur]) => valeur !== undefined && ecole[champ as keyof Ecole] !== valeur,
  );
  Object.assign(ecole, Object.fromEntries(changes));
  return changes.map(([champ]) => LIBELLES_CHAMPS[champ] ?? champ);
}

export function modifierEcoleFictive(id: number, corps: ModifierEcoleRequete): Ecole | undefined {
  const ecole = stock().ecoles.find((e) => e.id === id);
  if (!ecole) return undefined;
  const champs = appliquer(ecole, corps);
  if (champs.length > 0) journaliser(id, "ECOLE_MODIFIEE", `Modifié : ${champs.join(", ")}`);
  return structuredClone(ecole);
}

export function ficheFictive(id: number): FicheEcole | undefined {
  const ecole = stock().ecoles.find((e) => e.id === id);
  if (!ecole) return undefined;
  const d = details(id);
  const comptes = ecole.comptes ?? { actifs: 0, enAttenteActivation: 0, desactives: 0, total: 0 };
  return structuredClone({
    ecole: { ...ecole, logo: aUnLogoFictif(id) },
    administrateur: d.administrateurs[0] ?? null,
    administrateurs: d.administrateurs,
    utilisation: {
      comptes,
      connexions30Jours: ecole.statut === "SUSPENDUE" ? 0 : (d.connexions.at(-1) ?? 0),
      deliberationsParStatut: DELIBERATIONS[id] ?? {},
      volumeDocumentsOctets: octetsPv(DELIBERATIONS[id]),
      sourcesEnAttente: SOURCES_EN_ATTENTE,
    },
    historique: d.historique,
  });
}

/** Les `nombre` derniers mois (AAAA-MM), mois en cours compris, du plus ancien au plus récent. */
function moisRecents(nombre: number): string[] {
  const maintenant = new Date();
  return Array.from({ length: nombre }, (_, i) => {
    const d = new Date(
      Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - (nombre - 1 - i), 1),
    );
    return d.toISOString().slice(0, 7);
  });
}

export function utilisationFictive(nombreDeMois: number): UtilisationPlateforme {
  const { ecoles } = stock();
  const mois = moisRecents(nombreDeMois);
  return structuredClone({
    ecolesParStatut: {
      ACTIVE: ecoles.filter((e) => e.statut === "ACTIVE").length,
      SUSPENDUE: ecoles.filter((e) => e.statut === "SUSPENDUE").length,
    },
    mois,
    ecoles: ecoles.map((e) => {
      const connexions = details(e.id).connexions.slice(-nombreDeMois);
      return {
        id: e.id,
        code: e.code,
        nom: e.nom,
        statut: e.statut,
        comptes: e.comptes ?? { actifs: 0, enAttenteActivation: 0, desactives: 0, total: 0 },
        deliberationsEnCours: enCours(DELIBERATIONS[e.id]),
        connexionsParMois: [
          ...Array<number>(nombreDeMois - connexions.length).fill(0),
          ...connexions,
        ],
      };
    }),
    sourcesEnAttente: SOURCES_EN_ATTENTE,
  });
}

function ecoleDeLaSession(): Ecole {
  const { ecoles } = stock();
  const ecole = ecoles.find((e) => e.code === CODE_ECOLE_SESSION) ?? ecoles[0];
  if (!ecole) throw new Error("Aucune école fictive.");
  return ecole;
}

/** Identifiant de l'école de la session fictive (routes /ecoles/courante). */
export function idEcoleSessionFictive(): number {
  return ecoleDeLaSession().id;
}

export function versEcoleCouranteFictive(e: Ecole): EcoleCouranteReponse {
  return versEcoleCourante(e);
}

function versEcoleCourante(e: Ecole): EcoleCouranteReponse {
  return {
    code: e.code,
    nom: e.nom,
    sigle: e.sigle,
    fuseauHoraire: e.fuseauHoraire,
    doubleAuthentification: e.doubleAuthentification,
    logo: aUnLogoFictif(e.id),
    // Comptes non désactivés, activés ou non (PARAM_GERER : la session fictive l'a).
    nombreComptesActifs: e.comptes ? e.comptes.total - e.comptes.desactives : null,
  };
}

export function ecoleCouranteFictive(): EcoleCouranteReponse {
  return versEcoleCourante(ecoleDeLaSession());
}

export function parametrerEcoleFictive(corps: ParametrerEcoleRequete): EcoleCouranteReponse {
  const ecole = ecoleDeLaSession();
  if (appliquer(ecole, corps).length > 0) {
    journaliser(ecole.id, "ECOLE_MODIFIEE", "Réglages de l’école");
  }
  return versEcoleCourante(ecole);
}
