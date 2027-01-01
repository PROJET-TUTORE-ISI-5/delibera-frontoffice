import "server-only";

import { config } from "@/lib/config";

/** Vitrine publique d'une école (décision 0053 de l'API) : ce que sa page de connexion montre. */
export type VitrineEcole = { code: string; nom: string; sigle: string; logo: boolean };

/**
 * GET /vitrine/ecoles/{code}, sans jeton : `null` pour un code inconnu ou une école suspendue,
 * `undefined` si l'API ne répond pas (la page reste alors utilisable, sans vitrine).
 */
export async function lireVitrine(code: string): Promise<VitrineEcole | null | undefined> {
  if (config.sessionFictive) {
    return { code, nom: `École fictive ${code}`, sigle: code, logo: false };
  }
  try {
    const reponse = await fetch(
      `${config.apiUrl}/api/v1/vitrine/ecoles/${encodeURIComponent(code)}`,
      {
        headers: { accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(config.delaiApi),
      },
    );
    if (reponse.status === 404) return null;
    if (!reponse.ok) return undefined;
    const v = (await reponse.json()) as Partial<VitrineEcole>;
    if (typeof v.code !== "string" || typeof v.nom !== "string") return undefined;
    return { code: v.code, nom: v.nom, sigle: v.sigle ?? v.code, logo: v.logo === true };
  } catch {
    return undefined;
  }
}

/** Adresse du logo de la vitrine, servi par le relais sans session. */
export function urlLogoVitrine(code: string): string {
  return `${config.basePath}/api/v1/vitrine/ecoles/${encodeURIComponent(code)}/logo`;
}
