/** Étapes de la première connexion : trois si l'école exige la double authentification. */
export function etapesPremiereConnexion(avecDoubleAuthentification: boolean) {
  return avecDoubleAuthentification
    ? [{ title: "Mot de passe" }, { title: "Vérification" }, { title: "Vos accès" }]
    : [{ title: "Mot de passe" }, { title: "Vos accès" }];
}

/** Clé secrète lisible par groupes de quatre caractères (« JBSW Y3DP EHPK 3PXP »). */
export function grouperCle(cle: string): string {
  return (cle.replace(/\s+/g, "").match(/.{1,4}/g) ?? []).join(" ");
}
