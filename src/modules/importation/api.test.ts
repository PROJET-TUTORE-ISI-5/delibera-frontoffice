import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErreurApi } from "@/lib/api/probleme";
import { texte } from "@/test/langue";

const { client } = vi.hoisted(() => ({
  client: { televerser: vi.fn(), post: vi.fn(), url: vi.fn(), get: vi.fn(), patch: vi.fn() },
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import { analyser, corriger, lireLignes, urlModele, valider } from "./api";
import { erreurImport } from "./erreurs";

beforeEach(() => {
  client.televerser.mockReset();
  client.post.mockReset();
});

describe("appels de l'assistant", () => {
  it("téléverse le fichier, le type et l'année en multipart", async () => {
    // Étant donné un fichier choisi
    client.televerser.mockResolvedValue({ id: 1 });
    const fichier = new File(["matricule\n"], "notes.csv", { type: "text/csv" });

    // Quand on l'analyse
    await analyser(fichier, "NOTES", 51);

    // Alors le formulaire part vers /imports
    const [chemin, formulaire] = client.televerser.mock.calls[0];
    expect(chemin).toBe("/imports");
    expect((formulaire as FormData).get("type")).toBe("NOTES");
    expect((formulaire as FormData).get("anneeId")).toBe("51");
    expect(((formulaire as FormData).get("fichier") as File).name).toBe("notes.csv");
  });

  it("valide avec la correspondance et les lignes exclues", async () => {
    client.post.mockResolvedValue({ id: 7 });
    await valider(7, { correspondance: {}, lignesExclues: [12] });
    expect(client.post).toHaveBeenCalledWith("/imports/7/validation", {
      correspondance: {},
      lignesExclues: [12],
    });
  });

  it("lit les lignes avec la correspondance choisie, une entrée par colonne", async () => {
    client.get.mockResolvedValue({ content: [] });
    await lireLignes(7, { page: 2, anomalies: true, correspondance: { matricule: "Mat." } });
    expect(client.get).toHaveBeenCalledWith("/imports/7/lignes", {
      page: 2,
      size: 50,
      anomalies: true,
      correspondance: ["matricule:Mat."],
    });
  });

  it("corrige des cellules par PATCH sur les lignes", async () => {
    client.patch.mockResolvedValue({ id: 7 });
    await corriger(7, [{ ligne: 3, colonne: 0, valeur: "ETU-0002" }], {});
    expect(client.patch).toHaveBeenCalledWith("/imports/7/lignes", {
      corrections: [{ ligne: 3, colonne: 0, valeur: "ETU-0002" }],
      correspondance: {},
    });
  });

  it("corrige en fictif : le matricule saisi lève l'anomalie, la valeur du fichier l'annule", async () => {
    const apercu = await analyser(new File(["x"], "f.csv"), "NOTES", 3, true);
    const corrige = await corriger(
      apercu.id,
      [{ ligne: 12, colonne: 0, valeur: "ETU-0099" }],
      {},
      true,
    );
    expect(corrige.nbCorrections).toBe(1);
    expect(corrige.anomalies.map((a) => a.ligne)).toEqual([58]);
    const lignes = await lireLignes(
      apercu.id,
      { page: 0, anomalies: false, correspondance: {} },
      true,
    );
    expect(lignes.totalElements).toBe(apercu.nbLignes);
    expect(lignes.content[10]).toMatchObject({ numero: 12, valeursFichier: { "0": "" } });
    const annule = await corriger(apercu.id, [{ ligne: 12, colonne: 0, valeur: "" }], {}, true);
    expect(annule.nbCorrections).toBe(0);
  });

  it("demande le modèle au format voulu", () => {
    urlModele("NOTES_RATTRAPAGE", "CSV");
    expect(client.url).toHaveBeenCalledWith("/imports/modeles/NOTES_RATTRAPAGE", { format: "CSV" });
  });

  it("joue l'API fictive sans appeler le relais", async () => {
    const fichier = new File(["x"], "fictif.xlsx");
    const apercu = await analyser(fichier, "NOTES", 3, true);
    const rapport = await valider(apercu.id, { correspondance: {}, lignesExclues: [5] }, true);
    expect(client.televerser).not.toHaveBeenCalled();
    expect(rapport.importees).toBe(apercu.nbLignes - 2 - 1);
    await expect(
      valider(apercu.id, { correspondance: {}, lignesExclues: [] }, true),
    ).rejects.toMatchObject({
      code: "IMPORT_DEJA_VALIDE",
    });
  });
});

describe("erreurImport", () => {
  it("propose de téléverser à nouveau un aperçu expiré", () => {
    const erreur = new ErreurApi({ status: 404, code: "RESSOURCE_INTROUVABLE" });
    expect(erreurImport(erreur, "validation")).toMatchObject({ reprendre: true });
    expect(erreurImport(erreur, "analyse").reprendre).toBeUndefined();
  });

  it("renvoie vers le référentiel pour une année non ouverte", () => {
    const erreur = new ErreurApi({
      status: 422,
      code: "ANNEE_NON_OUVERTE",
      detail: "Année close.",
    });
    expect(erreurImport(erreur, "analyse")).toEqual({ message: "Année close.", referentiel: true });
  });

  it("signale un fichier trop gros", () => {
    expect(texte(erreurImport(new ErreurApi({ status: 413 }), "analyse").message)).toBe(
      "Le fichier dépasse 10 Mo.",
    );
  });
});
