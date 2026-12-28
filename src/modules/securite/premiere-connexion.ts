/** Une étape de la première connexion : clé de son libellé (« securite.etapes »). */
export type EtapePremiereConnexion = "motDePasse" | "verification" | "vosAcces";

/** Étapes de la première connexion : trois si l'école exige la double authentification. */
export function etapesPremiereConnexion(
  avecDoubleAuthentification: boolean,
): EtapePremiereConnexion[] {
  return avecDoubleAuthentification
    ? ["motDePasse", "verification", "vosAcces"]
    : ["motDePasse", "vosAcces"];
}

/** Clé secrète lisible par groupes de quatre caractères (« JBSW Y3DP EHPK 3PXP »). */
export function grouperCle(cle: string): string {
  return (cle.replace(/\s+/g, "").match(/.{1,4}/g) ?? []).join(" ");
}
