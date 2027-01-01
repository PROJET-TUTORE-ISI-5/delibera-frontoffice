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

describe("contrôle du logo dans le navigateur (décisions 0034 et 0052 de l'API)", () => {
  it("accepte un PNG, un JPEG ou un SVG de toutes proportions", () => {
    expect(controlerLogo(png(64, 32))).toBe("image/png");
    expect(controlerLogo(png(4000, 1000))).toBe("image/png");
    expect(controlerLogo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]))).toBe("image/jpeg");
    expect(controlerLogo(svg('<svg viewBox="0 0 20 10"/>'))).toBe("image/svg+xml");
    expect(controlerLogo(svg('<svg width="120px" height="40"/>'))).toBe("image/svg+xml");
    expect(controlerLogo(png(64, 64))).toBe("image/png");
    expect(
      controlerLogo(svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>')),
    ).toBe("image/svg+xml");
    expect(controlerLogo(svg('<svg width="40" height="40"/>'))).toBe("image/svg+xml");
  });

  it("refuse un fichier trop gros, sans dimensions ou d'un autre format", () => {
    expect(controlerLogo(png(9000, 100))).toBe("LOGO_TROP_VOLUMINEUX");
    expect(controlerLogo(new Uint8Array(TAILLE_MAX_LOGO + 1))).toBe("LOGO_TROP_VOLUMINEUX");
    expect(controlerLogo(svg("<svg/>"))).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(svg('<svg width="100%" height="40"/>'))).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(svg('<svg viewBox="0 0 0 10"/>'))).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(svg("GIF89a"))).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(new Uint8Array())).toBe("LOGO_FORMAT_INVALIDE");
    expect(controlerLogo(svg('<!DOCTYPE svg><svg viewBox="0 0 1 1"/>'))).toBe(
      "LOGO_FORMAT_INVALIDE",
    );
  });
});
