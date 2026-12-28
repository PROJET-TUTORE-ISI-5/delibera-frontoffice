import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import en from "@/messages/en.json";

import { cleMessage, traduireMessage, type TraducteurLibre } from "./cles";

const t = createTranslator({ locale: "en", messages: en }) as unknown as TraducteurLibre;

describe("clés de message (décision 0019)", () => {
  it("traduit une clé du catalogue, variables comprises", () => {
    expect(traduireMessage(t, cleMessage("commun.version", { version: "1.2" }))).toBe(
      "Version 1.2",
    );
    expect(traduireMessage(t, "commun.reessayer")).toBe("Try again");
  });

  it("rend tel quel un texte qui n'est pas une clé connue", () => {
    expect(traduireMessage(t, "Motif requis.")).toBe("Motif requis.");
    expect(traduireMessage(t, "commun.inconnue")).toBe("commun.inconnue");
    expect(traduireMessage(t, "a | b")).toBe("a | b");
  });
});
