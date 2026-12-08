import type { z } from "zod";

import type { schemaAffectation, ValeursAffectation } from "./schemas";
import type { Affectation, DonneesAffectation } from "./types";

/**
 * Affectations de rôles du formulaire « Modifier le compte ». L'API ne remplace pas les
 * affectations d'un coup : elle en ajoute une (POST /utilisateurs/{id}/affectations) ou en retire
 * une (DELETE /utilisateurs/{id}/affectations/{affectationId}). Ces fonctions pures calculent les
 * appels à faire ; elles ne jugent pas les affectations (périmètre, période, rôle) : l'API le fait.
 */

type SortieAffectation = z.output<typeof schemaAffectation>;

/** Ligne du formulaire → corps attendu par l'API (AffectationRequete). */
export function versDonneesAffectation(a: SortieAffectation): DonneesAffectation {
  return {
    roleId: Number(a.roleId),
    typePerimetre: a.typePerimetre,
    perimetreId: a.typePerimetre === "ECOLE" ? null : Number(a.perimetreId),
    dateDebut: a.debut,
    dateFin: a.fin || null,
  };
}

/** Affectation de la fiche → ligne du formulaire, avec son identifiant. */
export function versValeursAffectation(a: Affectation): ValeursAffectation {
  return {
    affectationId: String(a.id),
    roleId: String(a.roleId),
    typePerimetre: a.typePerimetre,
    perimetreId: a.perimetreId === null ? "" : String(a.perimetreId),
    debut: a.dateDebut,
    fin: a.dateFin ?? "",
  };
}

/** Une ligne demandée : l'affectation qu'elle reprend (null pour une nouvelle) et son contenu. */
export type AffectationDemandee = { id: number | null; donnees: DonneesAffectation };

export type PlanAffectations = {
  /** À créer, avec la position de la ligne dans le formulaire (pour y afficher un refus). */
  aAjouter: { index: number; donnees: DonneesAffectation }[];
  /** Identifiants des affectations à retirer. */
  aRetirer: number[];
};

function identiques(actuelle: Affectation, demandee: DonneesAffectation): boolean {
  return (
    actuelle.roleId === demandee.roleId &&
    actuelle.typePerimetre === demandee.typePerimetre &&
    actuelle.perimetreId === demandee.perimetreId &&
    actuelle.dateDebut === demandee.dateDebut &&
    actuelle.dateFin === demandee.dateFin
  );
}

/**
 * Appels qui font passer le compte des affectations `actuelles` aux affectations `demandees`.
 * Une ligne reprise sans changement est gardée ; une ligne modifiée devient un ajout et un retrait
 * (l'API ne modifie pas une affectation). Une nouvelle ligne identique à une affectation que le
 * formulaire ne reprend plus la garde aussi : après un enregistrement interrompu, renvoyer le même
 * formulaire ne crée pas de doublon.
 */
export function planifierAffectations(
  actuelles: readonly Affectation[],
  demandees: readonly AffectationDemandee[],
): PlanAffectations {
  const gardees = new Set<number>();
  const enAttente: { index: number; donnees: DonneesAffectation }[] = [];

  demandees.forEach((d, index) => {
    const reprise = d.id === null ? undefined : actuelles.find((a) => a.id === d.id);
    if (reprise && !gardees.has(reprise.id) && identiques(reprise, d.donnees)) {
      gardees.add(reprise.id);
    } else {
      enAttente.push({ index, donnees: d.donnees });
    }
  });

  const aAjouter = enAttente.filter(({ donnees }) => {
    const pareille = actuelles.find((a) => !gardees.has(a.id) && identiques(a, donnees));
    if (!pareille) return true;
    gardees.add(pareille.id);
    return false;
  });

  return { aAjouter, aRetirer: actuelles.filter((a) => !gardees.has(a.id)).map((a) => a.id) };
}

/** Champ de la ligne sous lequel afficher un refus de l'API, d'après son code. */
const CHAMP_PAR_CODE: Record<string, keyof ValeursAffectation> = {
  PERIMETRE_INTROUVABLE: "perimetreId",
  PERIMETRE_INVALIDE: "perimetreId",
  DATE_DEBUT_OBLIGATOIRE: "debut",
  PERIODE_INVALIDE: "fin",
  ROLE_INCOMPATIBLE: "roleId",
  // Seul le rôle peut être inconnu : le compte, lui, a été lu juste avant.
  RESSOURCE_INTROUVABLE: "roleId",
};

export function champRefuse(code: string | undefined): keyof ValeursAffectation | undefined {
  return code === undefined ? undefined : CHAMP_PAR_CODE[code];
}
