import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// « server-only » refuse d'être importé hors d'un Server Component : neutre dans les tests.
vi.mock("server-only", () => ({}));

// next-intl (décision 0018) : rendu sans fournisseur, en français, avec le vrai catalogue ; les
// textes attendus par les tests restent ceux de l'interface française.
vi.mock("next-intl", async (importOriginal) => {
  const reel = await importOriginal<typeof import("next-intl")>();
  const messages = (await import("@/messages/fr.json")).default;
  return {
    ...reel,
    useLocale: () => "fr",
    useTranslations: (namespace?: string) =>
      reel.createTranslator({ locale: "fr", messages, namespace: namespace as never }),
  };
});
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = (await import("@/messages/fr.json")).default;
  return {
    getLocale: async () => "fr",
    getTranslations: async (namespace?: string) =>
      createTranslator({ locale: "fr", messages, namespace: namespace as never }),
  };
});

afterEach(() => cleanup());

// jsdom n'a pas matchMedia : les requêtes min-width / max-width (px ou rem) sont évaluées sur
// window.innerWidth (1 024 px par défaut dans jsdom ; un test peut le changer).
if (!window.matchMedia) {
  const largeur = (valeur: string, unite: string) => Number(valeur) * (unite === "rem" ? 16 : 1);
  window.matchMedia = (requete: string) => {
    const min = /min-width:\s*([\d.]+)(px|rem)/.exec(requete);
    const max = /max-width:\s*([\d.]+)(px|rem)/.exec(requete);
    const w = window.innerWidth;
    const matches =
      (!min || w >= largeur(min[1]!, min[2]!)) && (!max || w <= largeur(max[1]!, max[2]!));
    return {
      matches,
      media: requete,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList;
  };
}
