"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import {
  ajouterSemestreFictif,
  ajouterSessionFictive,
  changerStatutAnneeFictif,
  creerAnneeFictive,
  creerFiliereFictive,
  creerSpecialiteFictive,
  definirNiveauxFictifs,
  enregistrerClasseFictive,
  enregistrerCycleFictif,
  enregistrerElementCatalogueFictif,
  enregistrerMaquetteFictive,
  enregistrerNiveauFictif,
  modifierFiliereFictive,
  modifierSpecialiteFictive,
  supprimerMaquetteFictive,
  type EchecFictif,
} from "./fictif";
import {
  schemaAnnee,
  schemaClasse,
  schemaCodeLibelle,
  schemaCycle,
  schemaFiliere,
  schemaMaquette,
  schemaNiveau,
  schemaSemestre,
  schemaSession,
  schemaSpecialite,
  versCreerFiliereRequete,
  versDonneesClasse,
  versDonneesMaquette,
  versDonneesNiveau,
  versSemestreRequete,
  type ValeursAnnee,
  type ValeursClasse,
  type ValeursCodeLibelle,
  type ValeursCycle,
  type ValeursFiliere,
  type ValeursMaquette,
  type ValeursNiveau,
  type ValeursSemestre,
  type ValeursSession,
  type ValeursSpecialite,
} from "./schemas";
import {
  CATALOGUES,
  TRANSITIONS_ANNEE,
  type AnneeVue,
  type Catalogue,
  type ClasseVue,
  type Cycle,
  type DonneesCycle,
  type DonneesNiveau,
  type ElementCatalogueVue,
  type FiliereVue,
  type MaquetteVue,
  type Niveau,
  type ResultatReferentiel,
  type SemestreVue,
  type SessionVue,
  type SpecialiteVue,
  type TransitionAnnee,
} from "./types";

/**
 * Server Functions du référentiel (CU01). Chacune revalide ses entrées, puis l'API décide :
 * permission REFERENTIEL_GERER, école du jeton, codes uniques, règles du modèle (SPEC.md § 4).
 * La session fictive lève les mêmes erreurs que l'API (fictif.ts), traitées de la même façon.
 */

const MESSAGE_CODE_CYCLE = "Ce code est déjà utilisé par un autre cycle de l’école.";
const MESSAGE_CODE_NIVEAU = "Ce code est déjà utilisé par un autre niveau de l’école.";
const MESSAGE_DEJA_PRECEDE = "Ce niveau suit déjà un autre niveau : un niveau n’a qu’un précédent.";
const MESSAGE_BOUCLE = "Ce choix ferait revenir la chaîne des niveaux suivants sur elle-même.";
const MESSAGE_INVALIDE = "Certaines informations sont invalides.";
const INTROUVABLE: ResultatReferentiel = {
  ok: false,
  message: "Ce cycle ou ce niveau n’existe plus. La page a été rechargée.",
};
const DISPARU: ResultatReferentiel = {
  ok: false,
  message: "Cet élément n’existe plus. La page a été rechargée.",
};

function surChamp(champ: string, message: string): ResultatReferentiel {
  return { ok: false, message, erreurs: { [champ]: message } };
}

/**
 * Place d'une erreur de l'API dans l'écran : sous un champ ou en message général. `detail` : le
 * message de l'API, quand il existe, remplace `message` (il nomme l'année, le niveau ou l'EC).
 */
type Traduction = { champ?: string; message: string; detail?: true };
type Traductions = Readonly<Partial<Record<string, Traduction>>>;

/** Codes d'erreur de l'API (README du module referentiel de delibera-core-api). */
const TRADUCTIONS: Traductions = {
  // Lot A
  CODE_CYCLE_DEJA_UTILISE: { champ: "code", message: MESSAGE_CODE_CYCLE },
  CODE_NIVEAU_DEJA_UTILISE: { champ: "code", message: MESSAGE_CODE_NIVEAU },
  NIVEAU_DEJA_PRECEDE: { champ: "niveauSuivantId", message: MESSAGE_DEJA_PRECEDE, detail: true },
  CHAINE_NIVEAUX_EN_BOUCLE: { champ: "niveauSuivantId", message: MESSAGE_BOUCLE, detail: true },
  // Années, semestres, sessions
  CODE_ANNEE_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par une autre année de l’école.",
  },
  DATES_INVALIDES: { champ: "dateFin", message: "La date de fin doit suivre la date de début." },
  TRANSITION_ANNEE_INVALIDE: {
    message: "Ce changement de statut n’est plus possible. La page a été rechargée.",
    detail: true,
  },
  ANNEE_NON_MODIFIABLE: {
    message: "Cette année est clôturée ou archivée : elle ne change plus.",
    detail: true,
  },
  RANG_SEMESTRE_DEJA_UTILISE: {
    champ: "rang",
    message: "Ce rang est déjà pris par un autre semestre de l’année.",
  },
  RANG_INVALIDE: { champ: "rang", message: "Le rang commence à 1." },
  SESSION_DEJA_DEFINIE: { champ: "type", message: "L’année a déjà une session de ce type." },
  // Filières, spécialités, classes
  CODE_FILIERE_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par une autre filière de l’école.",
  },
  CODE_SPECIALITE_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par une autre spécialité de l’école.",
  },
  NIVEAUX_OBLIGATOIRES: { champ: "niveauIds", message: "Choisissez au moins un niveau couvert." },
  NIVEAU_HORS_CYCLE: {
    champ: "niveauIds",
    message: "Un niveau choisi n’appartient pas au cycle de la filière.",
    detail: true,
  },
  NIVEAU_UTILISE: {
    champ: "niveauIds",
    message: "Une classe ou une maquette relie encore la filière à un niveau retiré.",
    detail: true,
  },
  LIBELLE_CLASSE_DEJA_UTILISE: {
    champ: "libelle",
    message: "L’année a déjà une classe de ce libellé.",
  },
  FILIERE_NE_COUVRE_PAS_NIVEAU: {
    champ: "filiereId",
    message: "La filière ne couvre pas ce niveau.",
    detail: true,
  },
  SPECIALITE_HORS_FILIERE: {
    champ: "specialiteId",
    message: "La spécialité n’appartient pas à la filière.",
    detail: true,
  },
  // Catalogue
  CODE_UE_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par une autre UE de l’école.",
  },
  CODE_EC_DEJA_UTILISE: {
    champ: "code",
    message: "Ce code est déjà utilisé par un autre EC de l’école.",
  },
  // Maquettes
  MAQUETTE_DEJA_DEFINIE: {
    champ: "ueId",
    message: "Cette UE est déjà programmée à ce niveau et à ce semestre.",
  },
  FILIERES_OBLIGATOIRES: { champ: "filiereIds", message: "Choisissez au moins une filière." },
  ENSEIGNEMENTS_OBLIGATOIRES: { message: "Ajoutez au moins un enseignement." },
  EC_EN_DOUBLE: { message: "Le même EC figure deux fois dans l’UE.", detail: true },
  CREDITS_INVALIDES: { message: "Les crédits d’un enseignement sont positifs.", detail: true },
  TYPES_EVALUATION_OBLIGATOIRES: {
    message: "Chaque enseignement a au moins un type d’évaluation.",
    detail: true,
  },
  LIBELLE_EVALUATION_EN_DOUBLE: {
    message: "Deux types d’évaluation d’un enseignement ont le même libellé.",
    detail: true,
  },
  POURCENTAGE_INVALIDE: {
    message: "Un pourcentage est compris entre 0 (exclu) et 100.",
    detail: true,
  },
  POURCENTAGES_INVALIDES: {
    message: "Les pourcentages CC, TP et SN d’un enseignement doivent totaliser 100.",
    detail: true,
  },
};

/** Dans une maquette, filières et spécialités sont des listes. */
const SUR_MAQUETTE: Traductions = {
  FILIERE_NE_COUVRE_PAS_NIVEAU: {
    ...TRADUCTIONS.FILIERE_NE_COUVRE_PAS_NIVEAU!,
    champ: "filiereIds",
  },
  SPECIALITE_HORS_FILIERE: { ...TRADUCTIONS.SPECIALITE_HORS_FILIERE!, champ: "specialiteIds" },
};

/**
 * Résultat d'un refus de l'API. `introuvable` : message d'un objet disparu (404) ; celui du lot A
 * nomme le cycle ou le niveau.
 */
function echec(
  erreur: unknown,
  surcharges: Traductions = {},
  introuvable: ResultatReferentiel = DISPARU,
): ResultatReferentiel {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  const traduction = erreur.code
    ? (surcharges[erreur.code] ?? TRADUCTIONS[erreur.code])
    : undefined;
  if (traduction) {
    const message = traduction.detail
      ? (erreur.probleme.detail ?? traduction.message)
      : traduction.message;
    return traduction.champ ? surChamp(traduction.champ, message) : { ok: false, message };
  }
  if (erreur.code === "RESSOURCE_INTROUVABLE") return introuvable;
  // 400 de validation de Spring : ni code, ni texte en français ; violations éventuelles par champ.
  if (erreur.status === 400) {
    return { ok: false, message: MESSAGE_INVALIDE, erreurs: erreur.erreursParChamp };
  }
  return { ok: false, message: erreur.messageUtilisateur, erreurs: erreur.erreursParChamp };
}

const RESULTATS_FICTIFS: Record<EchecFictif, ResultatReferentiel> = {
  INTROUVABLE,
  CODE_CYCLE_PRIS: surChamp("code", MESSAGE_CODE_CYCLE),
  CODE_NIVEAU_PRIS: surChamp("code", MESSAGE_CODE_NIVEAU),
  DEJA_PRECEDE: surChamp("niveauSuivantId", MESSAGE_DEJA_PRECEDE),
  BOUCLE: surChamp("niveauSuivantId", MESSAGE_BOUCLE),
};

const identifiant = z.number().int().nonnegative();

function invalide(issues: z.core.$ZodIssue[]): ResultatReferentiel {
  return {
    ok: false,
    message: MESSAGE_INVALIDE,
    erreurs: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])),
  };
}

/**
 * Appelle l'API (ou la session fictive), puis revalide l'écran. Un objet disparu (404) recharge
 * aussi l'écran ; les autres refus le laissent tel quel, formulaire ouvert.
 */
async function executer(
  appel: () => unknown,
  surcharges: Traductions = {},
): Promise<ResultatReferentiel> {
  let resultat: unknown;
  try {
    resultat = await appel();
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 404) revalidatePath(ROUTES.referentiel);
    return echec(erreur, surcharges);
  }
  revalidatePath(ROUTES.referentiel);
  if (typeof resultat === "object" && resultat !== null && "id" in resultat) {
    const { id } = resultat;
    if (typeof id === "number") return { ok: true, id };
  }
  return { ok: true };
}

// --- Lot A : cycles et niveaux ---

/** Création (id null) ou modification d'un cycle. */
export async function enregistrerCycle(
  id: number | null,
  valeurs: ValeursCycle,
): Promise<ResultatReferentiel> {
  const lecture = schemaCycle.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return INTROUVABLE;
  const donnees: DonneesCycle = lecture.data;

  let enregistre: number;
  try {
    if (config.sessionFictive) {
      const resultat = enregistrerCycleFictif(id, donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      enregistre = resultat.id;
    } else if (id === null) {
      enregistre = (await appelerApi<Cycle>("/cycles", { methode: "POST", corps: donnees })).id;
    } else {
      enregistre = (await appelerApi<Cycle>(`/cycles/${id}`, { methode: "PUT", corps: donnees }))
        .id;
    }
  } catch (erreur) {
    return echec(erreur, {}, INTROUVABLE);
  }
  revalidatePath(ROUTES.referentiel);
  return { ok: true, id: enregistre };
}

/** Création (id null) ou modification d'un niveau, niveau suivant compris. */
export async function enregistrerNiveau(
  id: number | null,
  valeurs: ValeursNiveau,
): Promise<ResultatReferentiel> {
  const lecture = schemaNiveau.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return INTROUVABLE;
  const donnees: DonneesNiveau = versDonneesNiveau(lecture.data);

  let enregistre: number;
  try {
    if (config.sessionFictive) {
      const resultat = enregistrerNiveauFictif(id, donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      enregistre = resultat.id;
    } else if (id === null) {
      enregistre = (await appelerApi<Niveau>("/niveaux", { methode: "POST", corps: donnees })).id;
    } else {
      enregistre = (await appelerApi<Niveau>(`/niveaux/${id}`, { methode: "PUT", corps: donnees }))
        .id;
    }
  } catch (erreur) {
    return echec(erreur, {}, INTROUVABLE);
  }
  revalidatePath(ROUTES.referentiel);
  return { ok: true, id: enregistre };
}

// --- Lot B : années, semestres, sessions ---

/** Création d'une année (statut EN_PREPARATION). Code et dates ne changent plus ensuite. */
export async function creerAnnee(valeurs: ValeursAnnee): Promise<ResultatReferentiel> {
  const lecture = schemaAnnee.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  const donnees = lecture.data;
  return executer(() =>
    config.sessionFictive
      ? creerAnneeFictive(donnees)
      : appelerApi<AnneeVue>("/annees-academiques", { methode: "POST", corps: donnees }),
  );
}

const transitionAnnee = z.enum(TRANSITIONS_ANNEE);

/** Ouverture, clôture ou archivage d'une année (POST /annees-academiques/{id}/<transition>). */
export async function changerStatutAnnee(
  anneeId: number,
  transition: TransitionAnnee,
): Promise<ResultatReferentiel> {
  if (!identifiant.safeParse(anneeId).success || !transitionAnnee.safeParse(transition).success) {
    return DISPARU;
  }
  return executer(() =>
    config.sessionFictive
      ? changerStatutAnneeFictif(anneeId, transition)
      : appelerApi<AnneeVue>(`/annees-academiques/${anneeId}/${transition}`, { methode: "POST" }),
  );
}

export async function ajouterSemestre(
  anneeId: number,
  valeurs: ValeursSemestre,
): Promise<ResultatReferentiel> {
  const lecture = schemaSemestre.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (!identifiant.safeParse(anneeId).success) return DISPARU;
  const donnees = versSemestreRequete(lecture.data);
  return executer(() =>
    config.sessionFictive
      ? ajouterSemestreFictif(anneeId, donnees)
      : appelerApi<SemestreVue>(`/annees-academiques/${anneeId}/semestres`, {
          methode: "POST",
          corps: donnees,
        }),
  );
}

export async function ajouterSession(
  anneeId: number,
  valeurs: ValeursSession,
): Promise<ResultatReferentiel> {
  const lecture = schemaSession.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (!identifiant.safeParse(anneeId).success) return DISPARU;
  const donnees = lecture.data;
  return executer(() =>
    config.sessionFictive
      ? ajouterSessionFictive(anneeId, donnees)
      : appelerApi<SessionVue>(`/annees-academiques/${anneeId}/sessions-evaluation`, {
          methode: "POST",
          corps: donnees,
        }),
  );
}

// --- Lot B : filières et spécialités ---

/**
 * Création (id null : POST /filieres, niveaux couverts compris) ou modification d'une filière :
 * PUT /filieres/{id} (code, libellé), puis PUT /filieres/{id}/niveaux. Les deux remplacent : en cas
 * de refus des niveaux, un nouvel envoi du même formulaire est sans risque.
 */
export async function enregistrerFiliere(
  id: number | null,
  valeurs: ValeursFiliere,
): Promise<ResultatReferentiel> {
  const lecture = schemaFiliere.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return DISPARU;
  const donnees = versCreerFiliereRequete(lecture.data);
  const codeLibelle = { code: donnees.code, libelle: donnees.libelle };
  const niveaux = { niveauIds: donnees.niveauIds };

  if (id === null) {
    return executer(() =>
      config.sessionFictive
        ? creerFiliereFictive(donnees)
        : appelerApi<FiliereVue>("/filieres", { methode: "POST", corps: donnees }),
    );
  }
  return executer(async () => {
    if (config.sessionFictive) {
      modifierFiliereFictive(id, codeLibelle);
      return definirNiveauxFictifs(id, niveaux);
    }
    await appelerApi<FiliereVue>(`/filieres/${id}`, { methode: "PUT", corps: codeLibelle });
    return appelerApi<FiliereVue>(`/filieres/${id}/niveaux`, { methode: "PUT", corps: niveaux });
  });
}

/** Création (id null) ou modification (code, libellé) d'une spécialité. */
export async function enregistrerSpecialite(
  id: number | null,
  valeurs: ValeursSpecialite,
): Promise<ResultatReferentiel> {
  const lecture = schemaSpecialite.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return DISPARU;
  const { code, libelle } = lecture.data;
  const filiereId = Number(lecture.data.filiereId);

  if (id === null) {
    const donnees = { filiereId, code, libelle };
    return executer(() =>
      config.sessionFictive
        ? creerSpecialiteFictive(donnees)
        : appelerApi<SpecialiteVue>("/specialites", { methode: "POST", corps: donnees }),
    );
  }
  return executer(() =>
    config.sessionFictive
      ? modifierSpecialiteFictive(id, { code, libelle })
      : appelerApi<SpecialiteVue>(`/specialites/${id}`, {
          methode: "PUT",
          corps: { code, libelle },
        }),
  );
}

// --- Lot B : classes ---

/** Création (id null) ou modification d'une classe ; l'API ignore l'année à la modification. */
export async function enregistrerClasse(
  id: number | null,
  valeurs: ValeursClasse,
): Promise<ResultatReferentiel> {
  const lecture = schemaClasse.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return DISPARU;
  const donnees = versDonneesClasse(lecture.data);
  return executer(() => {
    if (config.sessionFictive) return enregistrerClasseFictive(id, donnees);
    return id === null
      ? appelerApi<ClasseVue>("/classes", { methode: "POST", corps: donnees })
      : appelerApi<ClasseVue>(`/classes/${id}`, { methode: "PUT", corps: donnees });
  });
}

// --- Lot B : catalogue ---

const catalogue = z.enum(CATALOGUES);

/** Création (id null) ou modification d'une UE (/ues) ou d'un EC (/ecs). */
export async function enregistrerElementCatalogue(
  type: Catalogue,
  id: number | null,
  valeurs: ValeursCodeLibelle,
): Promise<ResultatReferentiel> {
  const lecture = schemaCodeLibelle.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (!catalogue.safeParse(type).success) return DISPARU;
  if (id !== null && !identifiant.safeParse(id).success) return DISPARU;
  const donnees = lecture.data;
  return executer(() => {
    if (config.sessionFictive) return enregistrerElementCatalogueFictif(type, id, donnees);
    return id === null
      ? appelerApi<ElementCatalogueVue>(`/${type}`, { methode: "POST", corps: donnees })
      : appelerApi<ElementCatalogueVue>(`/${type}/${id}`, { methode: "PUT", corps: donnees });
  });
}

// --- Lot B : maquettes ---

/**
 * Programmation (id null) ou remplacement d'une UE de la maquette, envoyée entière. Les crédits ne
 * sont jamais envoyés : l'API les calcule.
 */
export async function enregistrerMaquette(
  id: number | null,
  valeurs: ValeursMaquette,
): Promise<ResultatReferentiel> {
  const lecture = schemaMaquette.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error.issues);
  if (id !== null && !identifiant.safeParse(id).success) return DISPARU;
  const donnees = versDonneesMaquette(lecture.data);
  return executer(() => {
    if (config.sessionFictive) return enregistrerMaquetteFictive(id, donnees);
    return id === null
      ? appelerApi<MaquetteVue>("/maquettes", { methode: "POST", corps: donnees })
      : appelerApi<MaquetteVue>(`/maquettes/${id}`, { methode: "PUT", corps: donnees });
  }, SUR_MAQUETTE);
}

/** Suppression d'une UE de la maquette (refusée si l'année est clôturée ou archivée). */
export async function supprimerMaquette(id: number): Promise<ResultatReferentiel> {
  if (!identifiant.safeParse(id).success) return DISPARU;
  return executer(() =>
    config.sessionFictive
      ? supprimerMaquetteFictive(id)
      : appelerApi<void>(`/maquettes/${id}`, { methode: "DELETE" }),
  );
}
