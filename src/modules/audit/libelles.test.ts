import { describe, expect, it } from "vitest";

import { formatage, traducteur } from "@/test/langue";

import { ACTIONS_FICTIVES, fabriquerEntree } from "@/test/fixtures/audit";

import {
  comparerValeurs,
  filtresActifs,
  formaterValeur,
  grouperParJour,
  heure,
  nombreEntrees,
  retirerFiltre,
  VARIANTE_CATEGORIE,
} from "./libelles";

const DOUALA = "Africa/Douala";

const t = traducteur();
const f = formatage();

describe("affichage du journal", () => {
  it("donne à chaque catégorie la couleur du SPEC", () => {
    expect(VARIANTE_CATEGORIE).toEqual({
      SECURITE: "red",
      NOTE: "orange",
      DELIBERATION: "blue",
      AUTRE: "neutral",
    });
  });

  it("groupe les entrées par jour dans le fuseau de l'école", () => {
    // Étant donné une entrée à 23 h 30 UTC, déjà le lendemain à Douala (UTC+1)
    const tardive = fabriquerEntree({ id: 3, dateAction: "2026-07-10T23:30:00Z" });
    const matin = fabriquerEntree({ id: 2, dateAction: "2026-07-10T08:00:00Z" });
    const veille = fabriquerEntree({ id: 1, dateAction: "2026-07-09T08:00:00Z" });

    // Quand on les groupe
    const jours = grouperParJour([tardive, matin, veille], DOUALA);

    // Alors il y a trois jours, dans l'ordre reçu, avec l'heure de Douala
    expect(jours.map((j) => j.libelle)).toEqual([
      "samedi 11 juillet 2026",
      "vendredi 10 juillet 2026",
      "jeudi 9 juillet 2026",
    ]);
    expect(jours[1]?.entrees.map((e) => e.id)).toEqual([2]);
    expect(heure(tardive.dateAction, DOUALA)).toBe("00:30");
  });

  it("compte les entrées au singulier et au pluriel", () => {
    expect(nombreEntrees(t, 1)).toBe("1 entrée");
    expect(nombreEntrees(t, 1250)).toBe("1 250 entrées");
  });

  it("compare les valeurs champ par champ", () => {
    // Étant donné un état avant et après
    const lignes = comparerValeurs(
      { decision: "SOUS_CONDITION", ueExigees: ["ISI3101"], verrou: 2 },
      { decision: "ADMIS", verrou: 2, motif: "Assiduité" },
    );

    // Alors chaque champ apparaît, ceux qui changent sont marqués
    expect(lignes).toEqual([
      { champ: "decision", avant: "SOUS_CONDITION", apres: "ADMIS", change: true },
      { champ: "ueExigees", avant: '["ISI3101"]', apres: "—", change: true },
      { champ: "verrou", avant: "2", apres: "2", change: false },
      { champ: "motif", avant: "—", apres: "Assiduité", change: true },
    ]);
  });

  it("montre une création et une valeur simple", () => {
    expect(comparerValeurs(null, { libelle: "Ing 3 ISI A" })).toEqual([
      { champ: "libelle", avant: "—", apres: "Ing 3 ISI A", change: true },
    ]);
    expect(comparerValeurs(null, "2 entrée(s) exportée(s)")).toEqual([
      {
        champ: "audit.libelles.valeur",
        avant: "—",
        apres: "2 entrée(s) exportée(s)",
        change: true,
      },
    ]);
    expect(formaterValeur(true)).toBe("true");
    expect(formaterValeur(undefined)).toBe("—");
  });

  it("décrit les filtres posés", () => {
    // Étant donné tous les filtres
    const actifs = filtresActifs(
      t,
      f,
      {
        du: "2026-07-01",
        au: "2026-07-31",
        utilisateurId: 1201,
        action: "REFUS_ACCES",
        entite: "Classe",
        entiteId: 301,
        deliberationId: 3401,
        texte: "génie",
      },
      ACTIONS_FICTIVES,
      new Map([[1201, "Awa Exemple"]]),
      DOUALA,
    );

    // Alors chacun a une étiquette lisible
    expect(actifs.map((a) => a.label)).toEqual([
      "Du 01/07/2026 au 31/07/2026",
      "Auteur : Awa Exemple",
      "Action : Refus d'accès",
      "Objet : Classe n° 301",
      "Délibération n° 3401",
      "« génie »",
    ]);
  });

  it("décrit une borne seule, un auteur et une action inconnus", () => {
    const actifs = filtresActifs(
      t,
      f,
      { du: "2026-07-01", utilisateurId: 9, action: "ACTION_FUTURE" },
      ACTIONS_FICTIVES,
      new Map(),
      DOUALA,
    );
    expect(actifs.map((a) => a.label)).toEqual([
      "Depuis le 01/07/2026",
      "Auteur : utilisateur n° 9",
      "Action : ACTION_FUTURE",
    ]);
    expect(filtresActifs(t, f, { au: "2026-07-31" }, [], new Map(), DOUALA)[0]?.label).toBe(
      "Jusqu’au 31/07/2026",
    );
  });

  it("retire un filtre, et la période ou l'objet en entier", () => {
    const filtres = {
      du: "2026-07-01",
      au: "2026-07-31",
      entite: "Classe",
      entiteId: 301,
      texte: "x",
    };
    expect(retirerFiltre(filtres, "periode")).toEqual({
      entite: "Classe",
      entiteId: 301,
      texte: "x",
    });
    expect(retirerFiltre(filtres, "objet")).toEqual({
      du: "2026-07-01",
      au: "2026-07-31",
      texte: "x",
    });
    expect(retirerFiltre(filtres, "texte")).not.toHaveProperty("texte");
  });
});
