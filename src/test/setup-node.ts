import { vi } from "vitest";

// Préparation des tests de fonctions (*.test.ts), sous Node.
// « server-only » refuse d'être importé hors d'un Server Component : neutre dans les tests.
vi.mock("server-only", () => ({}));
