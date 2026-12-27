import { notFound } from "next/navigation";

/**
 * Adresse inconnue : la page introuvable de [locale] s'affiche, dans la langue de l'utilisateur
 * (le layout racine étant sous [locale], Next.js n'a pas de page introuvable globale).
 */
export default function AdresseInconnue() {
  notFound();
}
