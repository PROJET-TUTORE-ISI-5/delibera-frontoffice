"use server";

import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { appelerApi, appelerApiFichier } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { emettreCodeFictif, emettreCodesFictifs } from "./fictif-acces";
import { PDF_EXEMPLE_BASE64 } from "./pdf-exemple";
import type { CodeAccesEmis, FeuilleCodes, ResultatAction } from "./types";

/** Codes d'activation du portail étudiant (décision 0048 de l'API), pour le gestionnaire. */

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  AUCUN_CODE_A_EMETTRE: "portail.acces.serveur.aucunCode",
  ACCES_REFUSE: "portail.acces.serveur.accesRefuse",
  RESSOURCE_INTROUVABLE: "portail.acces.serveur.introuvable",
};

async function echec(erreur: unknown): Promise<{ ok: false; message: string }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("portail.acces.serveur.inattendue") };
  }
  const cle = erreur.code ? MESSAGES[erreur.code] : undefined;
  return {
    ok: false,
    message: cle
      ? await texteServeur(cle)
      : await messageErreurApi(erreur, erreur.messageUtilisateur),
  };
}

const identifiant = z.number().int().positive();

/** POST /acces-etudiants/codes : feuille PDF des codes d'un niveau. */
export async function emettreCodesNiveau(
  anneeId: number,
  niveauId: number,
  tous: boolean,
): Promise<ResultatAction<FeuilleCodes>> {
  if (!identifiant.safeParse(anneeId).success || !identifiant.safeParse(niveauId).success) {
    return { ok: false, message: await texteServeur("portail.acces.serveur.inattendue") };
  }
  try {
    if (config.sessionFictive) {
      emettreCodesFictifs(anneeId, niveauId, tous);
      return { ok: true, valeur: { nom: "codes-acces-exemple.pdf", base64: PDF_EXEMPLE_BASE64 } };
    }
    const fichier = await appelerApiFichier("/acces-etudiants/codes", {
      methode: "POST",
      corps: { anneeId, niveauId, tous },
    });
    return {
      ok: true,
      valeur: {
        nom: fichier.nom ?? "codes-acces.pdf",
        base64: Buffer.from(fichier.octets).toString("base64"),
      },
    };
  } catch (erreur) {
    return echec(erreur);
  }
}

/** POST /etudiants/{id}/code-acces : première remise ou mot de passe oublié. */
export async function emettreCodeEtudiant(
  etudiantId: number,
): Promise<ResultatAction<CodeAccesEmis>> {
  if (!identifiant.safeParse(etudiantId).success) {
    return { ok: false, message: await texteServeur("portail.acces.serveur.inattendue") };
  }
  try {
    const valeur = config.sessionFictive
      ? emettreCodeFictif(etudiantId)
      : await appelerApi<CodeAccesEmis>(`/etudiants/${etudiantId}/code-acces`, { methode: "POST" });
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
