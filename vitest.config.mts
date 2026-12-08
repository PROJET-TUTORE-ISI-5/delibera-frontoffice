import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Tests unitaires et de composants (AGENT.md, section 8). Les Server Components asynchrones ne se
// testent pas ici : leur comportement est vérifié par le test de fumée du pipeline.
//
// Deux projets : jsdom (un faux navigateur) ne sert qu'aux tests de composants (*.test.tsx). Les
// tests de fonctions (*.test.ts) tournent sous Node : recréer jsdom pour chacun d'eux prenait
// l'essentiel de la durée des tests.
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    env: { NEXT_PUBLIC_BASE_PATH: "/app", TZ: "UTC" },
    restoreMocks: true,
    // Deux workers au plus : au-delà, les postes à 6 Go de mémoire saturent et un worker peut
    // s'arrêter (code 134) au milieu d'un fichier.
    maxWorkers: 2,
    projects: [
      {
        extends: true,
        test: {
          name: "unitaires",
          environment: "node",
          include: ["src/**/*.test.ts"],
          setupFiles: ["./src/test/setup-node.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "composants",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/modules/**", "src/app/api/**", "src/components/espace/**"],
      exclude: ["**/*.test.*", "src/lib/utils.ts", "src/lib/with-ref.ts"],
      reporter: ["text", "html"],
    },
  },
});
