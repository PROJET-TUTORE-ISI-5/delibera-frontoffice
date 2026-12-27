import { vi } from "vitest";

// Préparation des tests de fonctions (*.test.ts), sous Node.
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
