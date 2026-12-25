import { describe, expect, it } from "vitest";

import { dateRelative, libellePastille, lienNotification } from "./libelles";

describe("libellés de la cloche", () => {
  it("ouvre le suivi de la délibération concernée, ou rien sans délibération", () => {
    expect(lienNotification({ deliberationId: 12 })).toBe("/deliberations/12");
    expect(lienNotification({ deliberationId: null })).toBeNull();
  });

  it("plafonne la pastille à 9+", () => {
    expect(libellePastille(3)).toBe("3");
    expect(libellePastille(12)).toBe("9+");
  });

  it("donne une date relative courte, puis la date", () => {
    const maintenant = new Date("2027-12-15T10:00:00");
    expect(dateRelative("2027-12-15T09:59:40", maintenant)).toBe("à l'instant");
    expect(dateRelative("2027-12-15T09:55:00", maintenant)).toBe("il y a 5 min");
    expect(dateRelative("2027-12-15T07:00:00", maintenant)).toBe("il y a 3 h");
    expect(dateRelative("2027-12-14T08:00:00", maintenant)).toBe("hier");
    expect(dateRelative("2027-12-01T08:00:00", maintenant)).toBe("01/12/2027");
    expect(dateRelative("pas une date", maintenant)).toBe("");
  });
});
