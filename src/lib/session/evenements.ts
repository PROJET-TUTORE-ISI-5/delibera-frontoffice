/**
 * Signal « session expirée » côté navigateur. Le client `api` (src/lib/api/client.ts) le lève sur
 * un 401 ; la coquille de l'espace l'écoute pour proposer de se reconnecter sur place (maquette
 * « Session expirée »). Sans écouteur (page publique), le client renvoie à la connexion.
 */

type Ecouteur = () => void;

const ecouteurs = new Set<Ecouteur>();

/** Abonne un écouteur ; renvoie la fonction de désabonnement. */
export function surSessionExpiree(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/** Prévient les écouteurs ; renvoie faux si personne n'écoute. */
export function signalerSessionExpiree(): boolean {
  if (ecouteurs.size === 0) return false;
  for (const ecouteur of ecouteurs) ecouteur();
  return true;
}
