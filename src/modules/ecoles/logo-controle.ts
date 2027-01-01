/**
 * Contrôle d'un logo côté client (décisions 0034 et 0052 de l'API), avant l'envoi : format
 * reconnu au contenu, 1 Mo au plus, de toutes proportions. L'API refait tout le contrôle, réduit
 * l'image à 512 px et nettoie le SVG ; ce module sert à répondre vite dans le navigateur et à
 * faire jouer l'API en session fictive.
 */

export const TAILLE_MAX_LOGO = 1024 * 1024;

/** Plus grand côté accepté par l'API au décodage (au-delà, refus ; en deçà, réduction). */
export const COTE_MAX_LOGO = 8192;

export type TypeLogo = "image/png" | "image/jpeg" | "image/svg+xml";

export type CodeRefusLogo = "LOGO_FORMAT_INVALIDE" | "LOGO_TROP_VOLUMINEUX";

export const MESSAGES_LOGO: Record<CodeRefusLogo, string> = {
  LOGO_FORMAT_INVALIDE: "ecoles.logo.logoDoitEtreFichier",
  LOGO_TROP_VOLUMINEUX: "ecoles.logo.logoFait1Mo",
};

const SIGNATURE_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SIGNATURE_JPEG = [0xff, 0xd8, 0xff];

/** Type du logo, ou le code du refus. */
export function controlerLogo(octets: Uint8Array): TypeLogo | CodeRefusLogo {
  if (octets.length === 0) return "LOGO_FORMAT_INVALIDE";
  if (octets.length > TAILLE_MAX_LOGO) return "LOGO_TROP_VOLUMINEUX";
  if (octets.length >= 24 && SIGNATURE_PNG.every((o, i) => octets[i] === o)) {
    const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
    const largeur = vue.getUint32(16);
    const hauteur = vue.getUint32(20);
    if (largeur === 0 || hauteur === 0) return "LOGO_FORMAT_INVALIDE";
    return largeur > COTE_MAX_LOGO || hauteur > COTE_MAX_LOGO
      ? "LOGO_TROP_VOLUMINEUX"
      : "image/png";
  }
  // Les dimensions d'un JPEG sont contrôlées par l'API, qui le convertit en PNG.
  if (octets.length >= 3 && SIGNATURE_JPEG.every((o, i) => octets[i] === o)) return "image/jpeg";
  const texte = new TextDecoder("utf-8", { fatal: false }).decode(octets).trim();
  const racine = /<svg\b[^>]*>/i.exec(texte)?.[0];
  if (!racine || /<!DOCTYPE/i.test(texte)) return "LOGO_FORMAT_INVALIDE";
  const viewBox = /\bviewBox\s*=\s*["']([^"']*)["']/i.exec(racine)?.[1];
  if (viewBox !== undefined) {
    const v = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    return v.length === 4 && v[2]! > 0 && v[3]! > 0 ? "image/svg+xml" : "LOGO_FORMAT_INVALIDE";
  }
  const dimension = (nom: string) =>
    Number(
      new RegExp(`\\b${nom}\\s*=\\s*["']([^"']*)["']`, "i")
        .exec(racine)?.[1]
        ?.trim()
        .replace(/px$/, ""),
    );
  return dimension("width") > 0 && dimension("height") > 0
    ? "image/svg+xml"
    : "LOGO_FORMAT_INVALIDE";
}
export function estRefusLogo(valeur: string): valeur is CodeRefusLogo {
  return valeur in MESSAGES_LOGO;
}
