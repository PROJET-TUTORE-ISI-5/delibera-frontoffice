import { describe, expect, it } from "vitest";

import { controlerLogo, TAILLE_MAX_LOGO } from "./logo-controle";

function png(largeur: number, hauteur: number): Uint8Array {
  const octets = new Uint8Array(33);
  octets.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
  const vue = new DataView(octets.buffer);
  vue.setUint32(16, largeur);
  vue.setUint32(20, hauteur);
  return octets;
}

const svg = (texte: string) => new TextEncoder().encode(texte);

describe("contrôle du logo dans le navigateur (décision 0034 de l'API)", () => {
  it("accepte un PNG ou un SVG carré", () => {
    expect(controlerLogo(png(64, 64))).toBe("image/png");
    expect(
      controlerLogo(svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>')),
    ).toBe("image/svg+xml");
    expect(controlerLogo(svg('<svg width="40" height="40"/>'))).toBe("image/svg+xml");
  });

  it("refuse un fichier non carré, trop gros ou d'un autre format", () => {
    expect(controlerLogo(png(64, 32))).toBe("LOGO_NON_CARRE");
    expect(controlerLogo(png(5000, 5000))).toBe("LOGO_TROP_VOLUMINEUX");
    expect(controlerLogo(new Uint8Array(TAILLE_MAX_LOGO + 1))).toBe("LOGO_TROP_VOLUMINEUX");
    expect(controlerLogo(svg('<svg viewBox="0 0 20 10"/>'))).toBe("LOGO_NON_CARRE");
    expect(controlerLogo(svg("<svg/>"))).toBe("LOGO_NON_CARRE");
    expect(controlerLogo(svg("GIF89a"))).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(new Uint8Array())).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(svg('<!DOCTYPE svg><svg viewBox="0 0 1 1"/>'))).toBe(
      "LOGO_FORMAT_INVALIDE",
    );
  });
});
