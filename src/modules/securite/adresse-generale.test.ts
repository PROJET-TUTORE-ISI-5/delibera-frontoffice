import { describe, expect, it } from "vitest";

import { ROUTES } from "@/lib/routes";

import { cibleDepuisAdresseGenerale } from "./adresse-generale";

const EFI = { id: 1, code: "EFI", nom: "École fictive I", fuseauHoraire: "Africa/Douala" };

describe("cibleDepuisAdresseGenerale (décision 0053 de l'API)", () => {
  it("conduit un compte d'une école à l'adresse de celle-ci", () => {
    const moi = { ecole: { ...EFI, adresse: "https://efi.delibera.space" }, autresEcoles: [] };
    expect(cibleDepuisAdresseGenerale(moi, "")).toBe("https://efi.delibera.space/");
    expect(cibleDepuisAdresseGenerale(moi, "/app")).toBe("https://efi.delibera.space/app/");
  });

  it("propose le choix à un compte de plusieurs écoles", () => {
    const moi = {
      ecole: { ...EFI, adresse: "https://efi.delibera.space" },
      autresEcoles: [{ id: 2, code: "EFM", nom: "M", adresse: "https://efm.delibera.space" }],
    };
    expect(cibleDepuisAdresseGenerale(moi, "")).toBe(ROUTES.choixEcole);
  });

  it("laisse ici la plateforme et les écoles sans adresse", () => {
    expect(cibleDepuisAdresseGenerale({ ecole: undefined, autresEcoles: [] }, "")).toBeUndefined();
    expect(cibleDepuisAdresseGenerale({ ecole: EFI, autresEcoles: [] }, "")).toBeUndefined();
  });
});
