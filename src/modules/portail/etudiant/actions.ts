"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { estRouteEtudiant, estRoutePubliqueEtudiant, ROUTES } from "@/lib/routes";
import { estJetonsSession, type JetonsSession } from "@/lib/session/cookies";
import {
  COOKIE_ETUDIANT_ACCES,
  COOKIE_ETUDIANT_RENOUVELLEMENT,
  cookiesEtudiant,
} from "@/lib/session/etudiant";
import type { TraducteurLibre } from "@/i18n/cles";
import { messageMotDePasseNonConforme } from "@/modules/securite/messages";

import { deposerFictif } from "./fictif";
import type { ReclamationEtudiant } from "./types";

/** Connexion, activation et réclamations de l'espace étudiant (décision 0048 de l'API). */

export type EtatFormulaireEtudiant = {
  message?: string;
  erreurs?: Record<string, string>;
  valeurs?: Record<string, string>;
};

const cle = (c: string) => `portail.etudiant.serveur.${c}`;

/** Retour après connexion : seulement une page de l'espace étudiant. */
function suiteEtudiant(suite: FormDataEntryValue | null): string {
  const s = typeof suite === "string" ? suite : "";
  const chemin = s.split("?")[0] ?? "";
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\")) return ROUTES.etudiant;
  if (!estRouteEtudiant(chemin) || estRoutePubliqueEtudiant(chemin)) return ROUTES.etudiant;
  return s;
}

async function ouvrirSessionEtudiant(jetons: JetonsSession) {
  const magasin = await cookies();
  for (const c of cookiesEtudiant(jetons, {
    basePath: config.basePath,
    secure: config.cookiesSecurises,
    dureeRenouvellement: config.dureeRenouvellement,
  })) {
    magasin.set(c.name, c.value, c.options);
  }
}

const texte = (f: FormData, nom: string) => {
  const v = f.get(nom);
  return typeof v === "string" ? v.trim() : "";
};

/** Champs vides : erreur sous chacun, sans appeler l'API. */
async function champsManquants(
  f: FormData,
  noms: readonly string[],
): Promise<Record<string, string> | undefined> {
  const manquants = noms.filter((n) => !texte(f, n));
  if (manquants.length === 0) return undefined;
  const requis = await texteServeur(cle("requis"));
  return Object.fromEntries(manquants.map((n) => [n, requis]));
}

async function refus(
  erreur: unknown,
  valeurs: Record<string, string>,
): Promise<EtatFormulaireEtudiant> {
  if (!estErreurApi(erreur)) return { message: await texteServeur(cle("inattendue")), valeurs };
  switch (erreur.code) {
    case "IDENTIFIANTS_INVALIDES":
      return { message: await texteServeur(cle("identifiantsInvalides")), valeurs };
    case "CODE_ACCES_INVALIDE":
      return { message: await texteServeur(cle("codeInvalide")), valeurs };
    case "ECOLE_SUSPENDUE":
      return { message: await texteServeur(cle("ecoleSuspendue")), valeurs };
    case "MOT_DE_PASSE_NON_CONFORME": {
      const t = (await getTranslations()) as unknown as TraducteurLibre;
      return {
        erreurs: {
          motDePasse: messageMotDePasseNonConforme(t, erreur.probleme.reglesNonRespectees),
        },
        valeurs,
      };
    }
    default:
      return {
        message: await messageErreurApi(erreur, await texteServeur(cle("inattendue"))),
        valeurs,
      };
  }
}

async function ouvrir(
  chemin: "/auth/etudiant/connexion" | "/auth/etudiant/activation",
  corps: Record<string, string>,
  valeurs: Record<string, string>,
  suite: string,
): Promise<EtatFormulaireEtudiant> {
  if (!config.sessionFictive) {
    try {
      const jetons = await appelerApi<unknown>(chemin, { methode: "POST", corps, jeton: null });
      if (!estJetonsSession(jetons))
        return { message: await texteServeur(cle("inattendue")), valeurs };
      await ouvrirSessionEtudiant(jetons);
    } catch (erreur) {
      return refus(erreur, valeurs);
    }
  }
  redirect(suite);
}

/** POST /auth/etudiant/connexion : code de l'école, matricule, mot de passe. */
export async function connecterEtudiant(
  _etat: EtatFormulaireEtudiant,
  f: FormData,
): Promise<EtatFormulaireEtudiant> {
  const valeurs = { ecole: texte(f, "ecole"), matricule: texte(f, "matricule") };
  const erreurs = await champsManquants(f, ["ecole", "matricule", "motDePasse"]);
  if (erreurs) return { erreurs, valeurs };
  return ouvrir(
    "/auth/etudiant/connexion",
    { ...valeurs, motDePasse: String(f.get("motDePasse")) },
    valeurs,
    suiteEtudiant(f.get("suite")),
  );
}

/** POST /auth/etudiant/activation : le code remis par l'école, puis le mot de passe choisi. */
export async function activerEtudiant(
  _etat: EtatFormulaireEtudiant,
  f: FormData,
): Promise<EtatFormulaireEtudiant> {
  const valeurs = {
    ecole: texte(f, "ecole"),
    matricule: texte(f, "matricule"),
    code: texte(f, "code"),
  };
  const erreurs = await champsManquants(f, ["ecole", "matricule", "code", "motDePasse"]);
  if (erreurs) return { erreurs, valeurs };
  if (f.get("motDePasse") !== f.get("confirmation")) {
    return {
      erreurs: { confirmation: await texteServeur(cle("confirmationDifferente")) },
      valeurs,
    };
  }
  return ouvrir(
    "/auth/etudiant/activation",
    { ...valeurs, motDePasse: String(f.get("motDePasse")) },
    valeurs,
    ROUTES.etudiant,
  );
}

/** POST /auth/etudiant/deconnexion, puis retour à la connexion étudiant. */
export async function deconnecterEtudiant(): Promise<void> {
  const magasin = await cookies();
  const jetonRenouvellement = magasin.get(COOKIE_ETUDIANT_RENOUVELLEMENT)?.value;
  if (jetonRenouvellement && !config.sessionFictive) {
    try {
      await appelerApi("/auth/etudiant/deconnexion", {
        methode: "POST",
        corps: { jetonRenouvellement },
        jeton: null,
      });
    } catch {
      // Session déjà close ou API injoignable : la déconnexion locale suffit.
    }
  }
  for (const nom of [COOKIE_ETUDIANT_ACCES, COOKIE_ETUDIANT_RENOUVELLEMENT]) {
    magasin.delete({ name: nom, path: config.basePath || "/" });
  }
  redirect(ROUTES.connexionEtudiant);
}

const depot = z.object({
  situationId: z.number().int().positive(),
  resultatEcId: z.number().int().positive().optional(),
  objet: z.string().trim().min(1).max(200),
  motif: z.string().trim().min(1).max(2000),
});

export type ResultatDepot =
  | { ok: true; reclamation: ReclamationEtudiant }
  | { ok: false; message: string; erreurs?: Record<string, string> };

const MESSAGES_DEPOT: Readonly<Partial<Record<string, string>>> = {
  RECLAMATION_HORS_DELAI: "horsDelai",
  RECLAMATION_INVALIDE: "reclamationInvalide",
  RESSOURCE_INTROUVABLE: "anneeIntrouvable",
};

/** POST /etudiant/reclamations : réclamation sur une année publiée, dans le délai. */
export async function deposerReclamation(saisie: {
  situationId: number;
  resultatEcId?: number;
  objet: string;
  motif: string;
}): Promise<ResultatDepot> {
  const lu = depot.safeParse(saisie);
  if (!lu.success) {
    const requis = await texteServeur(cle("requis"));
    const erreurs: Record<string, string> = {};
    for (const i of lu.error.issues) erreurs[String(i.path[0])] = requis;
    return { ok: false, message: await texteServeur(cle("champsInvalides")), erreurs };
  }
  try {
    if (config.sessionFictive) {
      const { situationId, resultatEcId, objet, motif } = lu.data;
      return { ok: true, reclamation: deposerFictif(situationId, resultatEcId, objet, motif) };
    }
    const jeton = (await cookies()).get(COOKIE_ETUDIANT_ACCES)?.value;
    if (!jeton) redirect(ROUTES.connexionEtudiant);
    const reclamation = await appelerApi<ReclamationEtudiant>("/etudiant/reclamations", {
      methode: "POST",
      corps: lu.data,
      jeton,
    });
    return { ok: true, reclamation };
  } catch (erreur) {
    if (!estErreurApi(erreur)) throw erreur;
    if (erreur.status === 401) redirect(ROUTES.connexionEtudiant);
    const c = erreur.code ? MESSAGES_DEPOT[erreur.code] : undefined;
    return {
      ok: false,
      message: c
        ? await texteServeur(cle(c))
        : await messageErreurApi(erreur, await texteServeur(cle("inattendue"))),
    };
  }
}
