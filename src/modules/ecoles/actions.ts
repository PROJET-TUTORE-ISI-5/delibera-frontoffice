"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { traduireResultat } from "@/i18n/serveur";
import { config } from "@/lib/config";
import { routeFicheEcole, ROUTES } from "@/lib/routes";

import {
  changerStatutFictif,
  creerEcoleFictive,
  inviterAdministrateurFictif,
  modifierEcoleFictive,
  parametrerEcoleFictive,
  remplacerAdministrateurFictif,
  renvoyerLienAdministrateurFictif,
  type EchecFictif,
} from "./fictif";
import {
  schemaAdministrateur,
  schemaModificationEcole,
  schemaNouvelleEcole,
  schemaReglagesEcole,
  schemaSuspension,
  versDonneesNouvelleEcole,
  type ValeursAdministrateur,
  type ValeursModificationEcole,
  type ValeursNouvelleEcole,
  type ValeursReglagesEcole,
  type ValeursSuspension,
} from "./schemas";
import type {
  Administrateur,
  Ecole,
  ModifierEcoleRequete,
  ParametrerEcoleRequete,
  ResultatEcole,
} from "./types";

/**
 * Server Functions du module. Chacune revalide ses entrées, puis l'API décide : permission
 * ECOLE_GERER (console) ou PARAM_GERER (onglet « École »), code et adresse uniques sur la
 * plateforme, fuseau connu, motif de suspension, journal d'audit.
 */

const MESSAGES = {
  code: "ecoles.serveur.codeDejaUtiliseAutre",
  email: "ecoles.serveur.adresseDejaUtiliseeCompte",
  nom: "ecoles.serveur.saisissezNomEcole",
  sigle: "ecoles.serveur.sigleCompte212",
  fuseau: "ecoles.serveur.fuseauHoraireInconnu",
  motif: "ecoles.serveur.saisissezMotifSuspension",
  emailAdministrateur: "ecoles.serveur.adresseAdministrateurImpossible",
  dejaDansEcole: "ecoles.serveur.compteDejaDansEcole",
  dejaActif: "ecoles.serveur.administrateurDejaActif",
  partage: "ecoles.serveur.compteAdministrateurPartage",
  administrateurIntrouvable: "ecoles.serveur.administrateurIntrouvable",
};

const INTROUVABLE: ResultatEcole = { ok: false, message: "ecoles.serveur.ecoleIntrouvable" };

function surChamp(champ: string, message: string): ResultatEcole {
  return { ok: false, message, erreurs: { [champ]: message } };
}

function invalide(erreur: z.ZodError): ResultatEcole {
  return {
    ok: false,
    message: "ecoles.serveur.certainesInformationsInvalides",
    erreurs: Object.fromEntries(erreur.issues.map((i) => [i.path.join("."), i.message])),
  };
}

/** Codes d'erreur de l'API (README du module ecole de delibera-core-api). */
function echec(erreur: unknown): ResultatEcole {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "ecoles.serveur.erreurInattendueSurvenueReessayez" };
  }
  switch (erreur.code) {
    case "CODE_ECOLE_DEJA_UTILISE":
      return surChamp("code", MESSAGES.code);
    case "EMAIL_DEJA_UTILISE":
      return surChamp("administrateur.email", MESSAGES.email);
    case "NOM_OBLIGATOIRE":
      return surChamp("nom", erreur.probleme.detail ?? MESSAGES.nom);
    case "SIGLE_INVALIDE":
      return surChamp("sigle", erreur.probleme.detail ?? MESSAGES.sigle);
    case "FUSEAU_HORAIRE_INVALIDE":
      return surChamp("fuseauHoraire", erreur.probleme.detail ?? MESSAGES.fuseau);
    case "MOTIF_OBLIGATOIRE":
      return surChamp("motif", erreur.probleme.detail ?? MESSAGES.motif);
    case "RESSOURCE_INTROUVABLE":
      return INTROUVABLE;
    case "COMPTE_DEJA_DANS_L_ECOLE":
      return surChamp("email", MESSAGES.dejaDansEcole);
    case "ADMINISTRATEUR_DEJA_ACTIF":
      return { ok: false, message: MESSAGES.dejaActif };
    case "COMPTE_PARTAGE":
      return { ok: false, message: MESSAGES.partage };
    default:
      return {
        ok: false,
        message: erreur.probleme.detail ?? `erreursApi.statuts.${erreur.status}`,
        erreurs: erreur.erreursParChamp,
      };
  }
}

const RESULTATS_FICTIFS: Record<EchecFictif, ResultatEcole> = {
  INTROUVABLE,
  CODE_PRIS: surChamp("code", MESSAGES.code),
  EMAIL_PRIS: surChamp("administrateur.email", MESSAGES.email),
  DEJA_ACTIF: { ok: false, message: MESSAGES.dejaActif },
};

/** Erreurs du formulaire d'un administrateur seul (champ `email`, pas `administrateur.email`). */
function echecAdministrateur(erreur: unknown): ResultatEcole {
  if (estErreurApi(erreur) && erreur.code === "EMAIL_DEJA_UTILISE") {
    return surChamp("email", MESSAGES.emailAdministrateur);
  }
  if (estErreurApi(erreur) && erreur.code === "RESSOURCE_INTROUVABLE") {
    return { ok: false, message: MESSAGES.administrateurIntrouvable };
  }
  return echec(erreur);
}

function echecAdministrateurFictif(raison: EchecFictif): ResultatEcole {
  if (raison === "EMAIL_PRIS") return surChamp("email", MESSAGES.email);
  if (raison === "INTROUVABLE") return { ok: false, message: MESSAGES.administrateurIntrouvable };
  return RESULTATS_FICTIFS[raison];
}

/** Session fictive : un fuseau que le moteur JavaScript ne connaît pas est refusé, comme l'API. */
function fuseauInconnu(fuseau: string | undefined): boolean {
  if (fuseau === undefined) return false;
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: fuseau });
    return false;
  } catch {
    return true;
  }
}

/** Champs réellement transmis : un champ absent ne change pas (PATCH). */
function sansVides<T extends Record<string, unknown>>(corps: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(corps).filter(([, valeur]) => valeur !== undefined),
  ) as Partial<T>;
}

const identifiant = z.number().int().nonnegative();

/** Tableau de bord, liste et fiche : tout ce que la console affiche d'une école. */
function revaliderConsole(id?: number) {
  revalidatePath(ROUTES.plateforme);
  revalidatePath(ROUTES.ecoles);
  if (id !== undefined) revalidatePath(routeFicheEcole(id));
}

/** Crée l'école, active, et son premier administrateur (lien d'activation de 72 h). */
async function creerEcoleBrut(valeurs: ValeursNouvelleEcole): Promise<ResultatEcole> {
  const lecture = schemaNouvelleEcole.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error);
  const donnees = versDonneesNouvelleEcole(lecture.data);

  let id: number;
  try {
    if (config.sessionFictive) {
      const resultat = creerEcoleFictive(donnees);
      if (typeof resultat === "string") return RESULTATS_FICTIFS[resultat];
      id = resultat.id;
    } else {
      id = (await appelerApi<Ecole>("/ecoles", { methode: "POST", corps: donnees })).id;
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revaliderConsole();
  return { ok: true, id };
}

/** Suspend l'école : ses comptes ne se connectent plus, leurs sessions sont fermées. */
async function suspendreEcoleBrut(id: number, valeurs: ValeursSuspension): Promise<ResultatEcole> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  const lecture = schemaSuspension.safeParse(valeurs);
  if (!lecture.success) return surChamp("motif", MESSAGES.motif);
  try {
    if (config.sessionFictive) {
      if (!changerStatutFictif(id, "SUSPENDUE", lecture.data.motif)) return INTROUVABLE;
    } else {
      await appelerApi(`/ecoles/${id}/suspension`, { methode: "POST", corps: lecture.data });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revaliderConsole(id);
  return { ok: true };
}

/** Réactive l'école : ses comptes peuvent de nouveau se connecter. */
async function reactiverEcoleBrut(id: number): Promise<ResultatEcole> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  try {
    if (config.sessionFictive) {
      if (!changerStatutFictif(id, "ACTIVE")) return INTROUVABLE;
    } else {
      await appelerApi(`/ecoles/${id}/reactivation`, { methode: "POST" });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revaliderConsole(id);
  return { ok: true };
}

/**
 * Console (CU15) : modifie le nom, le fuseau ou la double authentification d'une école. Seuls les
 * champs transmis changent ; le code et le sigle ne se modifient pas ici.
 */
async function modifierEcoleBrut(
  id: number,
  corps: Partial<ValeursModificationEcole>,
): Promise<ResultatEcole> {
  if (!identifiant.safeParse(id).success) return INTROUVABLE;
  const lecture = schemaModificationEcole.partial().safeParse(corps);
  if (!lecture.success) return invalide(lecture.error);
  const requete: ModifierEcoleRequete = sansVides(lecture.data);
  if (Object.keys(requete).length === 0) return { ok: true };
  try {
    if (config.sessionFictive) {
      if (fuseauInconnu(requete.fuseauHoraire)) return surChamp("fuseauHoraire", MESSAGES.fuseau);
      if (!modifierEcoleFictive(id, requete)) return INTROUVABLE;
    } else {
      await appelerApi<Ecole>(`/ecoles/${id}`, { methode: "PATCH", corps: requete });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  revaliderConsole(id);
  return { ok: true };
}

/**
 * Onglet « École » (PARAM_GERER) : règle l'école de l'utilisateur connecté, jamais une autre
 * (aucun identifiant d'école n'est envoyé, BNF12). Seuls les champs transmis changent.
 */
async function parametrerEcoleBrut(corps: Partial<ValeursReglagesEcole>): Promise<ResultatEcole> {
  const lecture = schemaReglagesEcole.partial().safeParse(corps);
  if (!lecture.success) return invalide(lecture.error);
  const requete: ParametrerEcoleRequete = sansVides(lecture.data);
  if (Object.keys(requete).length === 0) return { ok: true };
  try {
    if (config.sessionFictive) {
      if (fuseauInconnu(requete.fuseauHoraire)) return surChamp("fuseauHoraire", MESSAGES.fuseau);
      parametrerEcoleFictive(requete);
    } else {
      await appelerApi("/ecoles/courante", { methode: "PATCH", corps: requete });
    }
  } catch (erreur) {
    return echec(erreur);
  }
  // Le nom et le sigle figurent dans la barre supérieure de toutes les pages.
  revalidatePath(ROUTES.accueil, "layout");
  return { ok: true };
}

/**
 * Décision 0045 – appel commun aux trois actions sur un administrateur : l'école est vérifiée,
 * puis l'API (ou la session fictive) décide.
 */
async function surAdministrateur(
  ecoleId: number,
  appel: () => Promise<Administrateur>,
  fictif: () => Administrateur | EchecFictif,
): Promise<ResultatEcole> {
  if (!identifiant.safeParse(ecoleId).success) return INTROUVABLE;
  try {
    if (config.sessionFictive) {
      const resultat = fictif();
      if (typeof resultat === "string") return echecAdministrateurFictif(resultat);
    } else {
      await appel();
    }
  } catch (erreur) {
    return echecAdministrateur(erreur);
  }
  revaliderConsole(ecoleId);
  return { ok: true };
}

/**
 * Invite un administrateur de plus, à tout moment : compte créé avec un lien d'activation (72 h),
 * ou compte d'une autre école invité (7 jours).
 */
async function inviterAdministrateurBrut(
  ecoleId: number,
  valeurs: ValeursAdministrateur,
): Promise<ResultatEcole> {
  const lecture = schemaAdministrateur.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error);
  return surAdministrateur(
    ecoleId,
    () =>
      appelerApi<Administrateur>(`/ecoles/${ecoleId}/administrateurs`, {
        methode: "POST",
        corps: lecture.data,
      }),
    () => inviterAdministrateurFictif(ecoleId, lecture.data),
  );
}

/** Remplace un administrateur qui n'a pas encore rejoint l'école ; l'ancien lien ne vaut plus. */
async function remplacerAdministrateurBrut(
  ecoleId: number,
  utilisateurId: number,
  valeurs: ValeursAdministrateur,
): Promise<ResultatEcole> {
  if (!identifiant.safeParse(utilisateurId).success) {
    return { ok: false, message: MESSAGES.administrateurIntrouvable };
  }
  const lecture = schemaAdministrateur.safeParse(valeurs);
  if (!lecture.success) return invalide(lecture.error);
  return surAdministrateur(
    ecoleId,
    () =>
      appelerApi<Administrateur>(`/ecoles/${ecoleId}/administrateurs/${utilisateurId}`, {
        methode: "PUT",
        corps: lecture.data,
      }),
    () => remplacerAdministrateurFictif(ecoleId, utilisateurId, lecture.data),
  );
}

/** Renvoie le lien d'activation ou d'invitation d'un administrateur en attente. */
async function renvoyerLienAdministrateurBrut(
  ecoleId: number,
  utilisateurId: number,
): Promise<ResultatEcole> {
  if (!identifiant.safeParse(utilisateurId).success) {
    return { ok: false, message: MESSAGES.administrateurIntrouvable };
  }
  return surAdministrateur(
    ecoleId,
    () =>
      appelerApi<Administrateur>(`/ecoles/${ecoleId}/administrateurs/${utilisateurId}/lien`, {
        methode: "POST",
      }),
    () => renvoyerLienAdministrateurFictif(ecoleId, utilisateurId),
  );
}

// --- Points d'entrée : résultats traduits dans la langue de l'interface (décision 0019) ---

export async function creerEcole(
  ...args: Parameters<typeof creerEcoleBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await creerEcoleBrut(...args));
}

export async function suspendreEcole(
  ...args: Parameters<typeof suspendreEcoleBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await suspendreEcoleBrut(...args));
}

export async function reactiverEcole(
  ...args: Parameters<typeof reactiverEcoleBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await reactiverEcoleBrut(...args));
}

export async function modifierEcole(
  ...args: Parameters<typeof modifierEcoleBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await modifierEcoleBrut(...args));
}

export async function parametrerEcole(
  ...args: Parameters<typeof parametrerEcoleBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await parametrerEcoleBrut(...args));
}

export async function inviterAdministrateur(
  ...args: Parameters<typeof inviterAdministrateurBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await inviterAdministrateurBrut(...args));
}

export async function remplacerAdministrateur(
  ...args: Parameters<typeof remplacerAdministrateurBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await remplacerAdministrateurBrut(...args));
}

export async function renvoyerLienAdministrateur(
  ...args: Parameters<typeof renvoyerLienAdministrateurBrut>
): Promise<ResultatEcole> {
  return traduireResultat(await renvoyerLienAdministrateurBrut(...args));
}
