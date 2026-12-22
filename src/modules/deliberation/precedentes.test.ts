import { describe, expect, it } from "vitest";

import type { LigneStatistiques } from "@/modules/documents/types";

import { filtrer, groupesParAnnee, lignesPrecedentes, SANS_FILTRE } from "./precedentes";
import type { DeliberationVue } from "./types";

const delib = (id: number, anneeCode: string, partiel: Partial<DeliberationVue> = {}) =>
  ({
    id,
    anneeCode,
    niveauCode: `ING${id}`,
    cycleLibelle: "Cycle Ingénieur",
    statut: "CLOTUREE",
    jury: [
      {
        utilisateurId: 1,
        nomComplet: "Marie Koné",
        qualite: "PRESIDENT",
        dateDesignation: "",
        compteActif: true,
      },
    ],
    ...partiel,
  }) as DeliberationVue;

const stat = (deliberationId: number, deliberes: number, admis: number) =>
  ({
    deliberationId,
    deliberes,
    admis,
    tauxAdmission: (admis * 100) / deliberes,
  }) as LigneStatistiques;

describe("délibérations précédentes", () => {
  it("ne garde que les clôturées, avec président et chiffres connus", () => {
    const lignes = lignesPrecedentes(
      [delib(1, "2025-2026"), delib(2, "2025-2026", { statut: "ROUVERTE" }), delib(3, "2024-2025")],
      [stat(1, 40, 30)],
    );
    expect(lignes.map((l) => l.deliberation.id)).toEqual([1, 3]);
    expect(lignes[0]).toMatchObject({
      president: "Marie Koné",
      chiffres: { deliberes: 40, admis: 30 },
    });
    expect(lignes[1]!.chiffres).toBeNull();
    expect(lignesPrecedentes([delib(1, "2025-2026")], null)[0]!.chiffres).toBeNull();
  });

  it("filtre et groupe par année, la plus récente d'abord", () => {
    const lignes = lignesPrecedentes(
      [
        delib(1, "2024-2025"),
        delib(2, "2025-2026", { cycleLibelle: "Cycle Licence", jury: [] }),
        delib(3, "2025-2026"),
      ],
      [stat(2, 10, 5), stat(3, 20, 10)],
    );
    expect(groupesParAnnee(lignes).map((g) => [g.annee, g.lignes.length, g.deliberes])).toEqual([
      ["2025-2026", 2, 30],
      ["2024-2025", 1, null],
    ]);
    expect(
      filtrer(lignes, { ...SANS_FILTRE, recherche: "kone" }).map((l) => l.deliberation.id),
    ).toEqual([1, 3]);
    expect(
      filtrer(lignes, { ...SANS_FILTRE, cycle: "Cycle Licence" }).map((l) => l.deliberation.id),
    ).toEqual([2]);
    expect(filtrer(lignes, { ...SANS_FILTRE, annee: "2024-2025" })).toHaveLength(1);
  });
});
