import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// « server-only » refuse d'être importé hors d'un Server Component : neutre dans les tests.
vi.mock("server-only", () => ({}));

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
