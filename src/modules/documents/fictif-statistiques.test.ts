import { beforeEach, describe, expect, it } from "vitest";

import {
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "@/modules/deliberation/fictif";

import { reponseFichierFictif } from "./fictif";
import {
  statistiquesFictives,
  statistiquesJuryFictives,
  statistiquesRattrapageFictives,
} from "./fictif-statistiques";

beforeEach(() => reinitialiserDeliberationsFictives());

describe("statistiques fictives", () => {
  it("couvre les délibérations lancées, comme l'API", () => {
    const stats = statistiquesFictives({});
    // Délibérations 1 (pré-délibérée) et 3 (clôturée) ; la 2 est en préparation.
    expect(stats.parNiveau.map((l) => l.deliberationId)).toEqual([3, 1]);
    expect(stats.provisoire).toBe(true);
    const cloturee = stats.parNiveau[0]!;
    const situations = situationsFictives(3);
    expect(cloturee.effectif).toBe(situations.length);
    expect(cloturee.deliberes).toBe(situations.length);
    expect(cloturee.provisoire).toBe(false);
    const admis = situations.filter((s) =>
      ["ADMIS", "ADMIS_APRES_RATTRAPAGE"].includes(s.etatRetenu),
    ).length;
    expect(cloturee.admis).toBe(admis);
    expect(cloturee.decisionsJury).toBe(situations.filter((s) => s.etatDecide).length);
    expect(stats.synthese.effectif).toBe(stats.parNiveau.reduce((s, l) => s + l.effectif, 0));
  });

  it("ne compte pas les dossiers à délibérer parmi les délibérés", () => {
    const enCours = statistiquesFictives({}).parNiveau[1]!;
    const aDeliberer = enCours.repartition.A_DELIBERER ?? 0;
    expect(aDeliberer).toBeGreaterThan(0);
    expect(enCours.deliberes).toBe(enCours.effectif - aDeliberer);
  });

  it("applique les filtres d'année et de filière", () => {
    expect(statistiquesFictives({ anneeId: 1 }).parNiveau.map((l) => l.deliberationId)).toEqual([
      3,
    ]);
    expect(statistiquesFictives({ anneeId: 1 }).provisoire).toBe(false);
    expect(statistiquesFictives({ filiereId: 41 }).parFiliere.map((l) => l.filiere)).toEqual([
      "TC",
      "TC",
    ]);
    expect(statistiquesFictives({ filiereId: 9999 }).synthese.effectif).toBe(0);
  });

  it("sert l'export XLSX par le relais", async () => {
    const reponse = reponseFichierFictif(
      ["v1", "statistiques", "export"],
      new URLSearchParams("anneeId=1"),
    )!;
    expect(reponse.headers.get("content-disposition")).toContain("statistiques.xlsx");
    const octets = new Uint8Array(await reponse.arrayBuffer());
    expect([octets[0], octets[1]]).toEqual([0x50, 0x4b]);
  });
});

describe("onglets fictifs (décision 0031 de l'API)", () => {
  it("calcule le rattrapage sur les mêmes délibérations que la vue d'ensemble", () => {
    const vue = statistiquesFictives({});
    const r = statistiquesRattrapageFictives({});
    expect(r.parNiveau.map((n) => n.deliberationId)).toEqual([3, 1]);
    expect(r.deliberes).toBe(vue.synthese.deliberes);
    expect(r.admisGraceAuRattrapage).toBe(vue.synthese.repartition.ADMIS_APRES_RATTRAPAGE ?? 0);
    expect(r.etudiantsAuRattrapage).toBeGreaterThan(0);
    expect(Object.values(r.issue).reduce((t, n) => t + n, 0)).toBe(r.etudiantsAuRattrapage);
    expect(r.uesValidees).toBeLessThanOrEqual(r.uesPresentees);
    // Du plus faible taux de session normale au plus fort.
    const taux = r.ues.map((u) => u.tauxSessionNormale ?? 101);
    expect(taux).toEqual([...taux].sort((a, b) => a - b));
    expect(r.situationsNonRenseignees).toBe(0);
  });

  it("compte les cas à délibérer et les propositions du jury", () => {
    const j = statistiquesJuryFictives({});
    expect(j.deliberations.map((d) => d.deliberationId)).toEqual([3, 1]);
    expect(j.propositionsConfirmees + j.propositionsModifiees).toBe(j.propositionsDefinitives);
    const a1 = situationsFictives(1).filter((s) => s.etatPropose === "A_DELIBERER").length;
    const a3 = situationsFictives(3).filter((s) => s.etatPropose === "A_DELIBERER").length;
    expect(j.casADeliberer).toBe(a1 + a3);
    expect(j.deliberations[0]!.dateCloture).not.toBeNull();
    expect(j.deliberations[1]!.dateCloture).toBeNull();
    expect(j.deliberations[0]!.seuils).toEqual([{ seuil: 45, seuilLimite: 42 }]);
  });
});
