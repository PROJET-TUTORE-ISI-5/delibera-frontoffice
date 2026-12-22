import { beforeEach, describe, expect, it } from "vitest";

import {
  ouvrirSeanceFictive,
  reinitialiserDeliberationsFictives,
  situationsFictives,
} from "@/modules/deliberation/fictif";
import {
  autoriserReouvertureFictive,
  demanderReouvertureFictive,
} from "@/modules/deliberation/fictif-reclamations";
import { statuerFictif } from "@/modules/deliberation/fictif-dossier";

import {
  genererPVFictif,
  procesVerbauxFictifs,
  reinitialiserDocumentsFictifs,
  reponseFichierFictif,
  signerPVFictif,
} from "./fictif";
import { LIGNES_PAR_PAGE, pdfFictif } from "./formats-fictifs";

beforeEach(() => {
  reinitialiserDeliberationsFictives();
  reinitialiserDocumentsFictifs();
});

const requete = (chemin: string, parametres = "") =>
  reponseFichierFictif(chemin.split("/"), new URLSearchParams(parametres));

describe("procès-verbaux fictifs", () => {
  it("part d'un PV version 1 signé pour la délibération clôturée", () => {
    const [pv] = procesVerbauxFictifs(3);
    expect(pv).toMatchObject({ version: 1, projet: false, signePar: "Session Exemple" });
    expect(() => genererPVFictif(3)).toThrow(/n'ont pas changé/);
  });

  it("refuse la génération avant la pré-délibération", () => {
    expect(() => genererPVFictif(2)).toThrow(/après la pré-délibération/);
  });

  it("génère un projet hors séance, qui ne se signe pas", () => {
    const pv = genererPVFictif(1);
    expect(pv).toMatchObject({ version: 1, projet: true, numero: "ECO-PV-2026-0001" });
    expect(() => signerPVFictif(pv.id)).toThrow(/pendant la séance/);
  });

  it("signe en séance la dernière version, si les résultats n'ont pas changé", () => {
    ouvrirSeanceFictive(1);
    const v1 = genererPVFictif(1);
    const v2 = genererPVFictif(1);
    expect(v2).toMatchObject({ version: 2, numero: v1.numero });
    expect(() => signerPVFictif(v1.id)).toThrow(/dernière version/);
    const s = situationsFictives(1).find((x) => x.etatPropose === "A_DELIBERER")!;
    statuerFictif(s.propositionId, {
      etat: "AJOURNE",
      motif: "Exemple",
      maquetteUeIds: [],
      verrou: s.verrou,
    });
    expect(() => signerPVFictif(v2.id)).toThrow(/résultats ont changé/);
    const v3 = genererPVFictif(1);
    expect(signerPVFictif(v3.id).signePar).toBe("Session Exemple");
    expect(() => signerPVFictif(v3.id)).toThrow(/déjà signé/);
  });
});

describe("fichiers fictifs du relais", () => {
  it("sert le PDF d'un PV", async () => {
    const reponse = requete("v1/proces-verbaux/1/fichier")!;
    expect(reponse.headers.get("content-type")).toBe("application/pdf");
    expect(reponse.headers.get("content-disposition")).toContain("ECO-PV-2026-0003-v1.pdf");
    const octets = new Uint8Array(await reponse.arrayBuffer());
    expect(new TextDecoder("latin1").decode(octets.slice(0, 8))).toBe("%PDF-1.4");
  });

  it("sert les listes après la clôture, en PDF ou en XLSX", async () => {
    const xlsx = requete("v1/deliberations/3/listes", "etat=ADMIS&format=xlsx")!;
    expect(xlsx.status).toBe(200);
    const octets = new Uint8Array(await xlsx.arrayBuffer());
    expect([octets[0], octets[1]]).toEqual([0x50, 0x4b]);
    expect(requete("v1/deliberations/1/listes")!.status).toBe(422);
    expect(requete("v1/deliberations/3/listes", "etat=ADMIS_APRES_RATTRAPAGE")!.status).toBe(422);
  });

  it("sert un relevé et laisse passer les autres routes", () => {
    const s = situationsFictives(3)[0]!;
    expect(requete(`v1/situations/${s.id}/releve`)!.headers.get("content-type")).toBe(
      "application/pdf",
    );
    expect(requete("v1/proces-verbaux/99/fichier")!.status).toBe(404);
    expect(requete("v1/deliberations/3/situations")).toBeNull();
  });
});

describe("PDF fictif", () => {
  const contenu = (pdf: Uint8Array) => new TextDecoder("latin1").decode(pdf);

  it("place chaque cellule d'une ligne de tableau à sa colonne", () => {
    const texte = contenu(pdfFictif("Titre", [["ETU-0001", "ADA Alice", 60]], [0, 70, 250]));
    expect(texte).toContain("50 750 Td (ETU-0001) Tj");
    expect(texte).toContain("120 750 Td (ADA Alice) Tj");
    expect(texte).toContain("300 750 Td (60) Tj");
  });

  it("signale les lignes qui ne tiennent pas sur la page", () => {
    const lignes = Array.from({ length: LIGNES_PAR_PAGE + 10 }, (_, i) => `Ligne ${i + 1}`);
    const texte = contenu(pdfFictif("Titre", lignes));
    expect(texte).toContain(`(Ligne ${LIGNES_PAR_PAGE - 1})`);
    expect(texte).not.toContain(`(Ligne ${LIGNES_PAR_PAGE})`);
    expect(texte).toContain("... et 11 autres lignes \\(extrait du document fictif\\).");
  });

  it("n'ajoute rien quand tout tient sur la page", () => {
    const lignes = Array.from({ length: LIGNES_PAR_PAGE }, (_, i) => `Ligne ${i + 1}`);
    expect(contenu(pdfFictif("Titre", lignes))).not.toContain("autres lignes");
  });
});

describe("réouverture", () => {
  it("refuse un PV identique au signé, puis génère un projet après correction", () => {
    // La réclamation d'exemple REC-2026-002 est reçue : demande puis autorisation.
    demanderReouvertureFictive(2, "Exemple");
    autoriserReouvertureFictive(3, 2, "Exemple");
    expect(() => genererPVFictif(3)).toThrow(/n'ont pas changé/);
    const s = situationsFictives(3).find((x) => x.etatPropose === "A_DELIBERER")!;
    statuerFictif(s.propositionId, {
      etat: "ADMIS",
      motif: "Correction après réclamation",
      maquetteUeIds: [],
      verrou: s.verrou,
    });
    expect(genererPVFictif(3)).toMatchObject({ version: 2, projet: true });
  });
});
