/**
 * Contrôle d'un logo côté client (décision 0034 de l'API), avant l'envoi : format reconnu au
 * contenu, 1 Mo, carré. L'API refait tout le contrôle et nettoie le SVG ; ce module sert à
 * répondre vite dans le navigateur et à faire jouer l'API en session fictive.
 */

export const TAILLE_MAX_LOGO = 1024 * 1024;

export type TypeLogo = "image/png" | "image/svg+xml";

export type CodeRefusLogo = "LOGO_FORMAT_INVALIDE" | "LOGO_TROP_VOLUMINEUX" | "LOGO_NON_CARRE";

export const MESSAGES_LOGO: Record<CodeRefusLogo, string> = {
  LOGO_FORMAT_INVALIDE: "Le logo doit être un fichier PNG ou SVG valide.",
  LOGO_TROP_VOLUMINEUX: "Le logo fait 1 Mo au plus.",
  LOGO_NON_CARRE: "Le logo doit être carré (largeur égale à la hauteur).",
};

const SIGNATURE_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Type du logo, ou le code du refus. */
export function controlerLogo(octets: Uint8Array): TypeLogo | CodeRefusLogo {
  if (octets.length === 0) return "LOGO_FORMAT_INVALIDE";
  if (octets.length > TAILLE_MAX_LOGO) return "LOGO_TROP_VOLUMINEUX";
  if (octets.length >= 24 && SIGNATURE_PNG.every((o, i) => octets[i] === o)) {
    const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
    const largeur = vue.getUint32(16);
    const hauteur = vue.getUint32(20);
    if (largeur === 0 || hauteur === 0) return "LOGO_FORMAT_INVALIDE";
    if (largeur !== hauteur) return "LOGO_NON_CARRE";
    return largeur > 4096 ? "LOGO_TROP_VOLUMINEUX" : "image/png";
  }
  const texte = new TextDecoder("utf-8", { fatal: false }).decode(octets).trim();
  const racine = /<svg\b[^>]*>/i.exec(texte)?.[0];
  if (!racine || /<!DOCTYPE/i.test(texte)) return "LOGO_FORMAT_INVALIDE";
  const viewBox = /\bviewBox\s*=\s*["']([^"']*)["']/i.exec(racine)?.[1];
  if (viewBox !== undefined) {
    const v = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (v.length !== 4 || !(v[2]! > 0) || !(v[3]! > 0)) return "LOGO_FORMAT_INVALIDE";
    return Math.abs(v[2]! - v[3]!) <= 1e-6 * Math.max(v[2]!, v[3]!)
      ? "image/svg+xml"
      : "LOGO_NON_CARRE";
  }
  const largeur = /\bwidth\s*=\s*["']([^"']*)["']/i.exec(racine)?.[1]?.trim();
  const hauteur = /\bheight\s*=\s*["']([^"']*)["']/i.exec(racine)?.[1]?.trim();
  return largeur && largeur === hauteur && !largeur.endsWith("%")
    ? "image/svg+xml"
    : "LOGO_NON_CARRE";
}

export function estRefusLogo(valeur: string): valeur is CodeRefusLogo {
  return valeur in MESSAGES_LOGO;
}
