import { describe, expect, it } from "vitest";

import { estTelephone, lienApplication } from "./ouvrir-application";

describe("page relais du lien de réinitialisation", () => {
  it("reconnaît un téléphone ou une tablette", () => {
    expect(estTelephone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(true);
    expect(estTelephone("Mozilla/5.0 (Linux; Android 15; Pixel 9)")).toBe(true);
    expect(estTelephone("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
  });

  it("construit le lien de l'application avec le jeton encodé", () => {
    expect(lienApplication("a+b/c=")).toBe("delibera://reinitialisation?jeton=a%2Bb%2Fc%3D");
  });
});
