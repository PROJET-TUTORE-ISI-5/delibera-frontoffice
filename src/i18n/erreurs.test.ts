import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import en from "@/messages/en.json";

import { traduireErreur } from "./erreurs";

const t = createTranslator({ locale: "en", messages: en, namespace: "erreursApi" });

describe("traduireErreur (décision 0019)", () => {
  it("traduit à partir du code, jamais du texte de l'API", () => {
    expect(
      traduireErreur(t, { status: 409, code: "MODIFICATION_CONCURRENTE", detail: "Ces données…" }),
    ).toBe("This data was changed by another user. Reload it and try again.");
  });

  it("affiche le détail de l'API pour un code sans traduction", () => {
    expect(
      traduireErreur(t, { status: 422, code: "MOTIF_OBLIGATOIRE", detail: "Motif requis." }),
    ).toBe("Motif requis.");
  });

  it("retombe sur le message du statut, puis sur un message générique", () => {
    expect(traduireErreur(t, { status: 404 })).toBe("The requested item could not be found.");
    expect(traduireErreur(t, { status: 418 })).toBe("An unexpected error occurred.");
  });
});
